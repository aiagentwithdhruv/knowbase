"""Collection repository."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.repositories.base_repo import BaseRepository


class CollectionRepository(BaseRepository):
    table_name = "collections"

    async def get_accessible(
        self,
        organization_id: str,
        user_role: str,
        user_department: Optional[str] = None,
        *,
        offset: int = 0,
        limit: int = 50,
    ) -> tuple[List[Dict[str, Any]], int]:
        """List collections the user can access based on role and department."""
        client = await self._client()
        query = (
            client.table(self.table_name)
            .select("*", count="exact")
            .eq("organization_id", organization_id)
            .is_("deleted_at", "null")
        )

        # Admins and department heads see everything
        if user_role not in ("admin", "department_head"):
            # Members see org-wide + their department collections
            if user_department:
                query = query.or_(
                    f"access_level.eq.organization,and(access_level.eq.department,department.eq.{user_department})"
                )
            else:
                query = query.eq("access_level", "organization")

        query = query.order("created_at", desc=True)
        query = query.range(offset, offset + limit - 1)

        result = await query.execute()
        total = result.count if result.count is not None else len(result.data or [])
        return result.data or [], total

    async def increment_document_count(
        self, collection_id: str, organization_id: str, delta: int = 1
    ) -> None:
        """Increment or decrement the denormalized document_count."""
        client = await self._client()
        # Fetch current count and update
        current = await self.get_by_id(collection_id, organization_id)
        if current:
            new_count = max(0, current.get("document_count", 0) + delta)
            await self.update(collection_id, organization_id, {"document_count": new_count})


collection_repo = CollectionRepository()
