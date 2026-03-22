"""Auth service: login, signup, token management."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, Optional
from uuid import uuid4

import structlog

from app.core.config import get_settings
from app.core.exceptions import BadRequestError, NotFoundError, UnauthorizedError
from app.core.security import create_access_token, create_refresh_token, decode_token
from app.integrations.supabase_client import get_supabase_anon_client
from app.repositories.user_repo import user_repo

logger = structlog.get_logger(__name__)


async def signup(
    email: str,
    password: str,
    display_name: str,
    organization_name: Optional[str] = None,
    organization_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Register a new user via Supabase Auth and create the users row."""
    anon = await get_supabase_anon_client()

    # Sign up via Supabase Auth
    try:
        auth_response = await anon.auth.sign_up(
            {"email": email, "password": password}
        )
    except Exception as exc:
        raise BadRequestError(f"Signup failed: {exc}")

    if not auth_response.user:
        raise BadRequestError("Signup failed: no user returned")

    auth_user = auth_response.user

    # If no org specified, create one
    if not organization_id:
        from app.integrations.supabase_client import get_supabase_service_client

        service = await get_supabase_service_client()
        org_name = organization_name or f"{display_name}'s Organization"
        org_slug = org_name.lower().replace(" ", "-").replace("'", "")[:50]
        org_result = await service.table("organizations").insert(
            {
                "name": org_name,
                "slug": org_slug,
            }
        ).execute()
        if not org_result.data:
            raise BadRequestError("Failed to create organization")
        organization_id = org_result.data[0]["id"]
        role = "admin"  # First user in org is admin
    else:
        role = "member"

    # Create the users row
    user_data = {
        "id": auth_user.id,
        "organization_id": organization_id,
        "email": email,
        "display_name": display_name,
        "role": role,
        "is_active": True,
        "last_login_at": datetime.now(timezone.utc).isoformat(),
    }
    user = await user_repo.create(user_data)

    tokens = _build_tokens(user)
    return {
        "access_token": tokens["access_token"],
        "refresh_token": tokens["refresh_token"],
        "user": _user_response(user),
    }


async def login(email: str, password: str) -> Dict[str, Any]:
    """Authenticate via Supabase Auth and return tokens."""
    anon = await get_supabase_anon_client()

    try:
        auth_response = await anon.auth.sign_in_with_password(
            {"email": email, "password": password}
        )
    except Exception as exc:
        raise UnauthorizedError(f"Login failed: {exc}")

    if not auth_response.user:
        raise UnauthorizedError("Invalid credentials")

    # Look up our user record
    user = await user_repo.get_by_auth_id(auth_response.user.id)
    if not user:
        raise UnauthorizedError("User account not found")

    if not user.get("is_active", True):
        raise UnauthorizedError("Account is deactivated")

    # Update last login
    await user_repo.update_last_login(user["id"], user["organization_id"])

    tokens = _build_tokens(user)
    return {
        "access_token": tokens["access_token"],
        "refresh_token": tokens["refresh_token"],
        "user": _user_response(user),
    }


async def refresh_token(refresh_token_str: str) -> Dict[str, Any]:
    """Exchange a refresh token for new access + refresh tokens."""
    payload = decode_token(refresh_token_str)

    if payload.get("type") != "refresh":
        raise UnauthorizedError("Invalid refresh token")

    user_id = payload.get("sub")
    if not user_id:
        raise UnauthorizedError("Invalid refresh token claims")

    user = await user_repo.get_by_auth_id(user_id)
    if not user:
        raise UnauthorizedError("User not found")

    tokens = _build_tokens(user)
    return {
        "access_token": tokens["access_token"],
        "refresh_token": tokens["refresh_token"],
        "user": _user_response(user),
    }


async def get_profile(user_id: str, organization_id: str) -> Dict[str, Any]:
    """Get the current user's profile."""
    user = await user_repo.get_by_id(user_id, organization_id)
    if not user:
        raise NotFoundError("User", user_id)
    return _user_response(user)


async def update_profile(
    user_id: str, organization_id: str, updates: Dict[str, Any]
) -> Dict[str, Any]:
    """Update the current user's profile fields."""
    # Filter to allowed fields
    allowed = {"display_name", "avatar_url"}
    filtered = {k: v for k, v in updates.items() if k in allowed and v is not None}

    if not filtered:
        raise BadRequestError("No valid fields to update")

    user = await user_repo.update(user_id, organization_id, filtered)
    if not user:
        raise NotFoundError("User", user_id)
    return _user_response(user)


# ── Private helpers ──────────────────────────────────────────────────────

def _build_tokens(user: Dict[str, Any]) -> Dict[str, str]:
    claims = {
        "sub": user["id"],
        "email": user["email"],
        "role": user["role"],
        "organization_id": user["organization_id"],
        "display_name": user.get("display_name", ""),
    }
    return {
        "access_token": create_access_token(claims),
        "refresh_token": create_refresh_token(claims),
    }


def _user_response(user: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": user["id"],
        "email": user["email"],
        "display_name": user.get("display_name", ""),
        "role": user["role"],
        "organization_id": user["organization_id"],
        "department": user.get("department"),
        "avatar_url": user.get("avatar_url"),
        "is_active": user.get("is_active", True),
        "last_login_at": user.get("last_login_at"),
        "created_at": user["created_at"],
    }
