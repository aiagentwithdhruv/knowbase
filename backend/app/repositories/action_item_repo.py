"""Action item repository."""

from __future__ import annotations

from typing import Any, Dict, List

from app.repositories.base_repo import BaseRepository


class ActionItemRepository(BaseRepository):
    table_name = "action_items"

    async def list_by_meeting(
        self,
        meeting_id: str,
        organization_id: str,
    ) -> List[Dict[str, Any]]:
        rows, _ = await self.list(
            organization_id,
            filters={"meeting_id": meeting_id},
            order_by="created_at",
            ascending=True,
            limit=100,
        )
        return rows

    async def create_many(self, items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        if not items:
            return []
        client = await self._client()
        result = await client.table(self.table_name).insert(items).execute()
        return result.data or []


action_item_repo = ActionItemRepository()
