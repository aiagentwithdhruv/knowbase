"""Message repository."""

from __future__ import annotations

from typing import Any, Dict, List

from app.repositories.base_repo import BaseRepository


class MessageRepository(BaseRepository):
    table_name = "messages"

    async def list_by_conversation(
        self,
        conversation_id: str,
        organization_id: str,
        *,
        offset: int = 0,
        limit: int = 50,
    ) -> tuple[List[Dict[str, Any]], int]:
        return await self.list(
            organization_id,
            filters={"conversation_id": conversation_id},
            order_by="created_at",
            ascending=True,
            offset=offset,
            limit=limit,
        )

    async def get_recent_messages(
        self,
        conversation_id: str,
        organization_id: str,
        limit: int = 10,
    ) -> List[Dict[str, Any]]:
        """Get the most recent messages for context window."""
        client = await self._client()
        result = (
            await client.table(self.table_name)
            .select("*")
            .eq("conversation_id", conversation_id)
            .eq("organization_id", organization_id)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        # Reverse so oldest first
        return list(reversed(result.data or []))


message_repo = MessageRepository()
