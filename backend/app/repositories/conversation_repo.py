"""Conversation repository."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.repositories.base_repo import BaseRepository


class ConversationRepository(BaseRepository):
    table_name = "conversations"

    async def list_by_user(
        self,
        user_id: str,
        organization_id: str,
        *,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[List[Dict[str, Any]], int]:
        return await self.list(
            organization_id,
            filters={"user_id": user_id},
            order_by="last_message_at",
            ascending=False,
            offset=offset,
            limit=limit,
        )

    async def increment_message_count(
        self,
        conversation_id: str,
        organization_id: str,
    ) -> None:
        """Increment message_count and update last_message_at."""
        from datetime import datetime, timezone

        current = await self.get_by_id(conversation_id, organization_id)
        if current:
            new_count = current.get("message_count", 0) + 1
            await self.update(
                conversation_id,
                organization_id,
                {
                    "message_count": new_count,
                    "last_message_at": datetime.now(timezone.utc).isoformat(),
                },
            )


conversation_repo = ConversationRepository()
