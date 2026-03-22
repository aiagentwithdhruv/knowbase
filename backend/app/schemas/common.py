"""Shared Pydantic schemas: envelopes, pagination, enums."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Dict, Generic, List, Optional, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


# ── Enums ────────────────────────────────────────────────────────────────

class UserRole(str, Enum):
    admin = "admin"
    department_head = "department_head"
    member = "member"
    viewer = "viewer"
    api = "api"


class DocumentStatus(str, Enum):
    pending = "pending"
    processing = "processing"
    ready = "ready"
    failed = "failed"


class MeetingStatus(str, Enum):
    pending = "pending"
    transcribing = "transcribing"
    summarizing = "summarizing"
    ready = "ready"
    failed = "failed"


class ConversationStatus(str, Enum):
    active = "active"
    archived = "archived"


class MessageRole(str, Enum):
    user = "user"
    assistant = "assistant"
    system = "system"


class AccessLevel(str, Enum):
    organization = "organization"
    department = "department"
    restricted = "restricted"


class PermissionLevel(str, Enum):
    read = "read"
    write = "write"
    admin = "admin"


class FeedbackType(str, Enum):
    thumbs_up = "thumbs_up"
    thumbs_down = "thumbs_down"
    correction = "correction"


class ActionItemStatus(str, Enum):
    pending = "pending"
    in_progress = "in_progress"
    completed = "completed"


class SourceType(str, Enum):
    upload = "upload"
    url = "url"
    api = "api"


class JobStatus(str, Enum):
    queued = "queued"
    processing = "processing"
    completed = "completed"
    failed = "failed"


# ── Response envelopes ───────────────────────────────────────────────────

class DataResponse(BaseModel, Generic[T]):
    """Standard single-item response."""
    data: T
    message: str = "ok"


class ListResponse(BaseModel, Generic[T]):
    """Standard list response with pagination."""
    data: List[T]
    total: int
    page: int = 1
    page_size: int = 20
    message: str = "ok"


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: Optional[Dict[str, Any]] = None


class ErrorResponse(BaseModel):
    error: ErrorDetail


# ── Pagination ───────────────────────────────────────────────────────────

class PaginationParams(BaseModel):
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


# ── Timestamps mixin ────────────────────────────────────────────────────

class TimestampMixin(BaseModel):
    created_at: datetime
    updated_at: Optional[datetime] = None
