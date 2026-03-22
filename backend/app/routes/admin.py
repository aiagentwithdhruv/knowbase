"""Admin routes: user management, AI config, API keys, ingestion status."""

from __future__ import annotations

import secrets
from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.core.exceptions import BadRequestError, NotFoundError
from app.core.security import CurrentUser, require_role
from app.integrations.redis_client import INGESTION_QUEUE, TRANSCRIPTION_QUEUE, get_queue_depth
from app.repositories.api_key_repo import api_key_repo
from app.repositories.chunk_repo import chunk_repo
from app.repositories.document_repo import document_repo
from app.repositories.user_repo import user_repo
from app.schemas.admin import (
    AdminUserResponse,
    AIConfigResponse,
    AIConfigUpdateRequest,
    ApiKeyCreateRequest,
    ApiKeyCreatedResponse,
    ApiKeyResponse,
    IngestionStatusResponse,
    UserInviteRequest,
    UserUpdateRequest,
)
from app.schemas.common import DataResponse, ListResponse
from app.services import audit_service

router = APIRouter(prefix="/admin", tags=["Admin"])


# ── Users ────────────────────────────────────────────────────────────────

@router.get("/users", response_model=ListResponse[AdminUserResponse])
async def list_users(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    user: CurrentUser = Depends(require_role("admin")),
):
    offset = (page - 1) * page_size
    users, total = await user_repo.list_by_org(
        user.organization_id, offset=offset, limit=page_size
    )
    return ListResponse(
        data=[AdminUserResponse(**u) for u in users],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("/users/invite", response_model=DataResponse[AdminUserResponse], status_code=201)
async def invite_user(
    body: UserInviteRequest,
    user: CurrentUser = Depends(require_role("admin")),
):
    # Check if user already exists
    existing = await user_repo.get_by_email(body.email, user.organization_id)
    if existing:
        raise BadRequestError(f"User with email {body.email} already exists in this organization")

    # Create user record (they'll set password on first login via Supabase Auth)
    new_user = await user_repo.create({
        "organization_id": user.organization_id,
        "email": body.email,
        "display_name": body.email.split("@")[0],
        "role": body.role.value,
        "department": body.department,
        "is_active": True,
    })

    await audit_service.log_action(
        user.organization_id,
        user.id,
        "user.invite",
        resource_type="user",
        resource_id=new_user["id"],
        details={"email": body.email, "role": body.role.value},
    )

    return DataResponse(data=AdminUserResponse(**new_user))


@router.patch("/users/{user_id}", response_model=DataResponse[AdminUserResponse])
async def update_user(
    user_id: str,
    body: UserUpdateRequest,
    user: CurrentUser = Depends(require_role("admin")),
):
    updates = body.model_dump(exclude_none=True)
    if "role" in updates:
        updates["role"] = updates["role"].value

    if not updates:
        raise BadRequestError("No fields to update")

    result = await user_repo.update(user_id, user.organization_id, updates)
    if not result:
        raise NotFoundError("User", user_id)

    await audit_service.log_action(
        user.organization_id,
        user.id,
        "user.update",
        resource_type="user",
        resource_id=user_id,
        details=updates,
    )

    return DataResponse(data=AdminUserResponse(**result))


@router.delete("/users/{user_id}", status_code=200)
async def deactivate_user(
    user_id: str,
    user: CurrentUser = Depends(require_role("admin")),
):
    result = await user_repo.update(user_id, user.organization_id, {"is_active": False})
    if not result:
        raise NotFoundError("User", user_id)

    await audit_service.log_action(
        user.organization_id,
        user.id,
        "user.deactivate",
        resource_type="user",
        resource_id=user_id,
    )

    return {"data": None, "message": "User deactivated"}


# ── AI Config ────────────────────────────────────────────────────────────

@router.get("/config/ai", response_model=DataResponse[AIConfigResponse])
async def get_ai_config(
    user: CurrentUser = Depends(require_role("admin")),
):
    """Get current AI configuration from org settings."""
    from app.integrations.supabase_client import get_supabase_service_client

    client = await get_supabase_service_client()
    result = (
        await client.table("organizations")
        .select("settings")
        .eq("id", user.organization_id)
        .single()
        .execute()
    )

    settings = result.data.get("settings", {}) if result.data else {}
    ai_config = settings.get("ai_config", {})

    return DataResponse(data=AIConfigResponse(**ai_config))


@router.patch("/config/ai", response_model=DataResponse[AIConfigResponse])
async def update_ai_config(
    body: AIConfigUpdateRequest,
    user: CurrentUser = Depends(require_role("admin")),
):
    """Update AI configuration in org settings."""
    from app.integrations.supabase_client import get_supabase_service_client

    client = await get_supabase_service_client()

    # Get current settings
    current = (
        await client.table("organizations")
        .select("settings")
        .eq("id", user.organization_id)
        .single()
        .execute()
    )
    settings = current.data.get("settings", {}) if current.data else {}
    ai_config = settings.get("ai_config", {})

    # Merge updates
    updates = body.model_dump(exclude_none=True)
    ai_config.update(updates)
    settings["ai_config"] = ai_config

    # Save
    await client.table("organizations").update({"settings": settings}).eq(
        "id", user.organization_id
    ).execute()

    await audit_service.log_action(
        user.organization_id,
        user.id,
        "config.ai.update",
        resource_type="organization",
        resource_id=user.organization_id,
        details=updates,
    )

    return DataResponse(data=AIConfigResponse(**ai_config))


# ── API Keys ─────────────────────────────────────────────────────────────

@router.get("/api-keys", response_model=ListResponse[ApiKeyResponse])
async def list_api_keys(
    user: CurrentUser = Depends(require_role("admin")),
):
    keys, total = await api_key_repo.list(user.organization_id, limit=100)
    return ListResponse(
        data=[ApiKeyResponse(**k) for k in keys],
        total=total,
    )


@router.post("/api-keys", response_model=DataResponse[ApiKeyCreatedResponse], status_code=201)
async def create_api_key(
    body: ApiKeyCreateRequest,
    user: CurrentUser = Depends(require_role("admin")),
):
    # Generate a secure key
    raw_key = f"kb_{secrets.token_urlsafe(32)}"
    key_hash = api_key_repo.hash_key(raw_key)
    key_prefix = raw_key[:11]  # "kb_" + first 8 chars

    api_key = await api_key_repo.create({
        "organization_id": user.organization_id,
        "name": body.name,
        "key_hash": key_hash,
        "key_prefix": key_prefix,
        "scopes": body.scopes,
        "rate_limit_hourly": body.rate_limit_hourly,
        "created_by": user.id,
    })

    await audit_service.log_action(
        user.organization_id,
        user.id,
        "api_key.create",
        resource_type="api_key",
        resource_id=api_key["id"],
        details={"name": body.name, "scopes": body.scopes},
    )

    return DataResponse(data=ApiKeyCreatedResponse(**api_key, raw_key=raw_key))


@router.delete("/api-keys/{key_id}", status_code=200)
async def revoke_api_key(
    key_id: str,
    user: CurrentUser = Depends(require_role("admin")),
):
    success = await api_key_repo.hard_delete(key_id, user.organization_id)
    if not success:
        raise NotFoundError("API Key", key_id)

    await audit_service.log_action(
        user.organization_id,
        user.id,
        "api_key.revoke",
        resource_type="api_key",
        resource_id=key_id,
    )

    return {"data": None, "message": "API key revoked"}


# ── Ingestion Status ────────────────────────────────────────────────────

@router.get("/ingestion/status", response_model=DataResponse[IngestionStatusResponse])
async def get_ingestion_status(
    user: CurrentUser = Depends(require_role("admin")),
):
    ingestion_depth = await get_queue_depth(INGESTION_QUEUE)
    transcription_depth = await get_queue_depth(TRANSCRIPTION_QUEUE)

    total_docs = await document_repo.count(user.organization_id)
    processing = await document_repo.count(user.organization_id, {"status": "processing"})
    ready = await document_repo.count(user.organization_id, {"status": "ready"})
    failed = await document_repo.count(user.organization_id, {"status": "failed"})
    total_chunks = await chunk_repo.count(user.organization_id)

    return DataResponse(
        data=IngestionStatusResponse(
            queued=ingestion_depth + transcription_depth,
            processing=processing,
            completed_today=ready,
            failed_today=failed,
            total_documents=total_docs,
            total_chunks=total_chunks,
        )
    )


@router.get("/usage")
async def get_usage(
    user: CurrentUser = Depends(require_role("admin")),
):
    """Token usage and cost analytics."""
    from app.services.analytics_service import get_cost_analytics

    costs = await get_cost_analytics(user.organization_id)
    return DataResponse(data=costs)
