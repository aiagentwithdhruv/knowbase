"""Base repository with common CRUD patterns against Supabase."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import structlog

from app.integrations.supabase_client import get_supabase_service_client

logger = structlog.get_logger(__name__)


class BaseRepository:
    """Provides standard CRUD operations for a Supabase table.

    All queries are scoped by organization_id. Subclasses set ``table_name``.
    """

    table_name: str = ""

    async def _client(self):
        return await get_supabase_service_client()

    async def get_by_id(
        self, id: str, organization_id: str, *, select: str = "*"
    ) -> Optional[Dict[str, Any]]:
        client = await self._client()
        result = (
            await client.table(self.table_name)
            .select(select)
            .eq("id", id)
            .eq("organization_id", organization_id)
            .is_("deleted_at", "null")
            .maybe_single()
            .execute()
        )
        return result.data

    async def list(
        self,
        organization_id: str,
        *,
        select: str = "*",
        filters: Optional[Dict[str, Any]] = None,
        order_by: str = "created_at",
        ascending: bool = False,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[List[Dict[str, Any]], int]:
        """List rows with org scoping, filters, ordering, and pagination.

        Returns (rows, total_count).
        """
        client = await self._client()
        query = (
            client.table(self.table_name)
            .select(select, count="exact")
            .eq("organization_id", organization_id)
        )

        # Soft-delete filter — only apply if table has deleted_at column
        if self.table_name not in ("audit_logs", "ai_decision_logs", "ai_feedback", "document_chunks", "action_items", "api_keys", "collection_permissions", "ingestion_jobs"):
            query = query.is_("deleted_at", "null")

        if filters:
            for key, value in filters.items():
                if value is not None:
                    query = query.eq(key, value)

        query = query.order(order_by, desc=not ascending)
        query = query.range(offset, offset + limit - 1)

        result = await query.execute()
        total = result.count if result.count is not None else len(result.data)
        return result.data or [], total

    async def create(self, data: Dict[str, Any]) -> Dict[str, Any]:
        client = await self._client()
        result = await client.table(self.table_name).insert(data).execute()
        if not result.data:
            raise RuntimeError(f"Failed to insert into {self.table_name}")
        return result.data[0]

    async def update(
        self, id: str, organization_id: str, data: Dict[str, Any]
    ) -> Optional[Dict[str, Any]]:
        data["updated_at"] = datetime.now(timezone.utc).isoformat()
        client = await self._client()
        result = (
            await client.table(self.table_name)
            .update(data)
            .eq("id", id)
            .eq("organization_id", organization_id)
            .execute()
        )
        return result.data[0] if result.data else None

    async def soft_delete(self, id: str, organization_id: str) -> bool:
        result = await self.update(
            id,
            organization_id,
            {"deleted_at": datetime.now(timezone.utc).isoformat()},
        )
        return result is not None

    async def hard_delete(self, id: str, organization_id: str) -> bool:
        client = await self._client()
        result = (
            await client.table(self.table_name)
            .delete()
            .eq("id", id)
            .eq("organization_id", organization_id)
            .execute()
        )
        return bool(result.data)

    async def count(
        self, organization_id: str, filters: Optional[Dict[str, Any]] = None
    ) -> int:
        client = await self._client()
        query = (
            client.table(self.table_name)
            .select("id", count="exact")
            .eq("organization_id", organization_id)
        )
        if filters:
            for key, value in filters.items():
                if value is not None:
                    query = query.eq(key, value)
        result = await query.execute()
        return result.count if result.count is not None else 0
