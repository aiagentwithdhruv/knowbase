"""Feedback schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from app.schemas.common import FeedbackType


class FeedbackCreateRequest(BaseModel):
    message_id: str
    conversation_id: str
    feedback_type: FeedbackType
    correction_text: Optional[str] = Field(default=None, max_length=5000)
    expected_source: Optional[str] = Field(default=None, max_length=500)


class FeedbackResponse(BaseModel):
    id: str
    message_id: str
    conversation_id: str
    feedback_type: FeedbackType
    correction_text: Optional[str] = None
    original_response: str
    submitted_by: str
    created_at: datetime
