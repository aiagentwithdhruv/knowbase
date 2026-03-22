"""Collection service: CRUD and access control."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

import structlog

from app.core.exceptions import BadRequestError, NotFoundError
from app.repositories.collection_repo import collection_repo
from app.services import audit_service

logger = structlog.get_logger(__name__)


async def create_collection(
    organization_id: str,
    user_id: str,
    *,
    name: str,
    description: Optional[str] = None,
    access_level: str = "organization",
    department: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Create a new collection."""
    data = {
        "organization_id": organization_id,
        "name": name,
        "description": description,
        "access_level": access_level,
        "department": department,
        "metadata": metadata or {},
        "created_by": user_id,
        "document_count": 0,
    }
    collection = await collection_repo.create(data)

    await audit_service.log_action(
        organization_id,
        user_id,
        "collection.create",
        resource_type="collection",
        resource_id=collection["id"],
        details={"name": name},
    )

    return collection


async def get_collection(
    collection_id: str, organization_id: str
) -> Dict[str, Any]:
    """Get a single collection."""
    collection = await collection_repo.get_by_id(collection_id, organization_id)
    if not collection:
        raise NotFoundError("Collection", collection_id)
    return collection


async def list_collections(
    organization_id: str,
    user_role: str,
    user_department: Optional[str] = None,
    *,
    page: int = 1,
    page_size: int = 20,
) -> tuple[List[Dict[str, Any]], int]:
    """List collections the user can access."""
    offset = (page - 1) * page_size
    return await collection_repo.get_accessible(
        organization_id,
        user_role,
        user_department,
        offset=offset,
        limit=page_size,
    )


async def update_collection(
    collection_id: str,
    organization_id: str,
    user_id: str,
    updates: Dict[str, Any],
) -> Dict[str, Any]:
    """Update collection fields."""
    allowed = {"name", "description", "access_level", "department", "metadata", "icon", "color"}
    filtered = {k: v for k, v in updates.items() if k in allowed and v is not None}

    if not filtered:
        raise BadRequestError("No valid fields to update")

    result = await collection_repo.update(collection_id, organization_id, filtered)
    if not result:
        raise NotFoundError("Collection", collection_id)

    await audit_service.log_action(
        organization_id,
        user_id,
        "collection.update",
        resource_type="collection",
        resource_id=collection_id,
        details=filtered,
    )

    return result


async def delete_collection(
    collection_id: str, organization_id: str, user_id: str
) -> bool:
    """Soft-delete a collection."""
    success = await collection_repo.soft_delete(collection_id, organization_id)
    if not success:
        raise NotFoundError("Collection", collection_id)

    await audit_service.log_action(
        organization_id,
        user_id,
        "collection.delete",
        resource_type="collection",
        resource_id=collection_id,
    )

    return True
