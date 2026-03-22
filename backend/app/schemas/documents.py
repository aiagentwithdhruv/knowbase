"""Document and chunk schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from app.schemas.common import DocumentStatus, SourceType


class DocumentResponse(BaseModel):
    id: str
    title: str
    source_type: SourceType
    status: DocumentStatus
    collection_id: str
    file_size_bytes: Optional[int] = None
    mime_type: Optional[str] = None
    chunk_count: int = 0
    version: int = 1
    error_message: Optional[str] = None
    metadata: Dict[str, Any] = {}
    uploaded_by: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None


class DocumentListFilter(BaseModel):
    collection_id: Optional[str] = None
    status: Optional[DocumentStatus] = None
    source_type: Optional[SourceType] = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)


class ChunkResponse(BaseModel):
    id: str
    document_id: str
    content: str
    chunk_index: int
    page: Optional[int] = None
    section: Optional[str] = None
    token_count: Optional[int] = None
    metadata: Dict[str, Any] = {}
    created_at: datetime


class IngestUrlRequest(BaseModel):
    url: str = Field(min_length=1)
    collection_id: str
    title: Optional[str] = None
    metadata: Dict[str, Any] = {}
