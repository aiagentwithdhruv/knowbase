"""Collection schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, Optional

from pydantic import BaseModel, Field

from app.schemas.common import AccessLevel


class CollectionCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: Optional[str] = None
    access_level: AccessLevel = AccessLevel.organization
    department: Optional[str] = None
    metadata: Dict[str, Any] = {}


class CollectionUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, max_length=200)
    description: Optional[str] = None
    access_level: Optional[AccessLevel] = None
    department: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class CollectionResponse(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    access_level: AccessLevel
    department: Optional[str] = None
    icon: Optional[str] = None
    color: Optional[str] = None
    document_count: int = 0
    metadata: Dict[str, Any] = {}
    created_by: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
