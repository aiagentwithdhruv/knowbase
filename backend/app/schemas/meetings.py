"""Meeting schemas."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from app.schemas.common import ActionItemStatus, MeetingStatus


class ActionItemResponse(BaseModel):
    id: str
    meeting_id: str
    text: str
    assignee: Optional[str] = None
    assignee_user_id: Optional[str] = None
    status: ActionItemStatus = ActionItemStatus.pending
    due_date: Optional[date] = None
    created_at: datetime
    updated_at: Optional[datetime] = None


class ActionItemUpdateRequest(BaseModel):
    status: Optional[ActionItemStatus] = None
    assignee: Optional[str] = None
    due_date: Optional[date] = None


class MeetingResponse(BaseModel):
    id: str
    title: str
    status: MeetingStatus
    collection_id: Optional[str] = None
    recording_url: Optional[str] = None
    file_size_bytes: Optional[int] = None
    duration_seconds: Optional[int] = None
    transcript: Optional[str] = None
    summary: Optional[str] = None
    key_decisions: Optional[List[str]] = None
    topics_discussed: Optional[List[str]] = None
    participants: Optional[List[str]] = None
    action_items: List[ActionItemResponse] = []
    error_message: Optional[str] = None
    uploaded_by: Optional[str] = None
    metadata: Dict[str, Any] = {}
    created_at: datetime
    updated_at: Optional[datetime] = None


class MeetingSummaryResponse(BaseModel):
    meeting_id: str
    summary: str
    key_decisions: List[str] = []
    action_items: List[ActionItemResponse] = []
    topics_discussed: List[str] = []
    duration_seconds: Optional[int] = None
    model: str = ""
    created_at: datetime


class MeetingListFilter(BaseModel):
    status: Optional[MeetingStatus] = None
    collection_id: Optional[str] = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)
