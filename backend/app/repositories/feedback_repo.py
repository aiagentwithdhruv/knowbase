"""Feedback repository."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.repositories.base_repo import BaseRepository


class FeedbackRepository(BaseRepository):
    table_name = "ai_feedback"

    async def get_by_message(
        self, message_id: str, organization_id: str
    ) -> Optional[Dict[str, Any]]:
        client = await self._client()
        result = (
            await client.table(self.table_name)
            .select("*")
            .eq("message_id", message_id)
            .eq("organization_id", organization_id)
            .maybe_single()
            .execute()
        )
        return result.data

    async def get_metrics(self, organization_id: str) -> Dict[str, Any]:
        """Get aggregated feedback metrics."""
        client = await self._client()

        thumbs_up = await self.count(organization_id, {"feedback_type": "thumbs_up"})
        thumbs_down = await self.count(organization_id, {"feedback_type": "thumbs_down"})
        corrections = await self.count(organization_id, {"feedback_type": "correction"})
        total = thumbs_up + thumbs_down + corrections

        return {
            "total_feedback": total,
            "thumbs_up": thumbs_up,
            "thumbs_down": thumbs_down,
            "corrections": corrections,
            "positive_rate": round(thumbs_up / total, 3) if total > 0 else 0.0,
        }


feedback_repo = FeedbackRepository()
