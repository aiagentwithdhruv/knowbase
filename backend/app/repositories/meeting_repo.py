"""Meeting repository."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.repositories.base_repo import BaseRepository


class MeetingRepository(BaseRepository):
    table_name = "meetings"

    async def update_status(
        self,
        meeting_id: str,
        organization_id: str,
        status: str,
        *,
        error_message: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        data: Dict[str, Any] = {"status": status}
        if error_message is not None:
            data["error_message"] = error_message
        return await self.update(meeting_id, organization_id, data)

    async def set_transcript(
        self,
        meeting_id: str,
        organization_id: str,
        transcript: str,
        duration_seconds: int,
    ) -> Optional[Dict[str, Any]]:
        return await self.update(
            meeting_id,
            organization_id,
            {
                "transcript": transcript,
                "duration_seconds": duration_seconds,
            },
        )

    async def set_summary(
        self,
        meeting_id: str,
        organization_id: str,
        summary: str,
        key_decisions: List[str],
        topics_discussed: List[str],
    ) -> Optional[Dict[str, Any]]:
        return await self.update(
            meeting_id,
            organization_id,
            {
                "summary": summary,
                "key_decisions": key_decisions,
                "topics_discussed": topics_discussed,
            },
        )


meeting_repo = MeetingRepository()
