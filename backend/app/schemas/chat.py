"""Chat and conversation schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from app.schemas.common import ConversationStatus, MessageRole


class Citation(BaseModel):
    document_id: str
    title: str
    page: Optional[int] = None
    section: Optional[str] = None
    chunk_id: Optional[str] = None
    relevance_score: Optional[float] = None


class MessageResponse(BaseModel):
    id: str
    conversation_id: str
    role: MessageRole
    content: str
    citations: Optional[List[Citation]] = None
    tokens_used: Optional[int] = None
    model: Optional[str] = None
    latency_ms: Optional[int] = None
    cost_usd: Optional[float] = None
    created_at: datetime


class ConversationResponse(BaseModel):
    id: str
    title: Optional[str] = None
    status: ConversationStatus
    message_count: int = 0
    last_message_at: Optional[datetime] = None
    created_at: datetime
    updated_at: Optional[datetime] = None


class ConversationCreateRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=200)


class ChatCompletionRequest(BaseModel):
    conversation_id: str
    message: str = Field(min_length=1, max_length=10000)
    collection_ids: Optional[List[str]] = None


class ChatCompletionResponse(BaseModel):
    message_id: str
    content: str
    citations: List[Citation] = []
    tokens_used: int = 0
    model: str = ""
    latency_ms: int = 0


# ── WebSocket message types ─────────────────────────────────────────────

class WSClientMessage(BaseModel):
    type: str  # "message" or "stop"
    content: Optional[str] = None
    reason: Optional[str] = None


class WSChunkMessage(BaseModel):
    type: str = "chunk"
    content: str
    index: int


class WSCitationsMessage(BaseModel):
    type: str = "citations"
    sources: List[Citation]


class WSDoneMessage(BaseModel):
    type: str = "done"
    message_id: str
    tokens_used: int
    latency_ms: int


class WSErrorMessage(BaseModel):
    type: str = "error"
    code: str
    message: str
