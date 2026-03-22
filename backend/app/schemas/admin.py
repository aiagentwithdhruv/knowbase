"""Admin schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, EmailStr, Field

from app.schemas.common import UserRole


class AIConfigResponse(BaseModel):
    chat_model: str = "gpt-4o"
    classification_model: str = "claude-3-5-haiku-latest"
    embedding_model: str = "text-embedding-3-small"
    temperature: float = 0.3
    max_tokens: int = 2048
    system_prompt: str = ""
    chunk_size: int = 1024
    chunk_overlap: int = 200
    top_k: int = 10
    rerank_top: int = 5
    hybrid_weight_vector: float = 0.6
    hybrid_weight_keyword: float = 0.4
    rate_limit_per_user_hourly: int = 50


class AIConfigUpdateRequest(BaseModel):
    chat_model: Optional[str] = None
    temperature: Optional[float] = Field(default=None, ge=0.0, le=2.0)
    max_tokens: Optional[int] = Field(default=None, ge=100, le=8192)
    system_prompt: Optional[str] = None
    chunk_size: Optional[int] = Field(default=None, ge=128, le=4096)
    chunk_overlap: Optional[int] = Field(default=None, ge=0, le=1024)
    top_k: Optional[int] = Field(default=None, ge=1, le=50)
    rerank_top: Optional[int] = Field(default=None, ge=1, le=20)
    hybrid_weight_vector: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    hybrid_weight_keyword: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    rate_limit_per_user_hourly: Optional[int] = Field(default=None, ge=1, le=1000)


class UserInviteRequest(BaseModel):
    email: EmailStr
    role: UserRole = UserRole.member
    department: Optional[str] = None


class UserUpdateRequest(BaseModel):
    role: Optional[UserRole] = None
    department: Optional[str] = None
    is_active: Optional[bool] = None


class AdminUserResponse(BaseModel):
    id: str
    email: str
    display_name: str
    role: UserRole
    department: Optional[str] = None
    is_active: bool = True
    last_login_at: Optional[datetime] = None
    created_at: datetime


class ApiKeyCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    scopes: List[str] = Field(default=["search", "chat"])
    rate_limit_hourly: int = Field(default=500, ge=1, le=10000)


class ApiKeyResponse(BaseModel):
    id: str
    name: str
    key_prefix: str
    scopes: List[str]
    rate_limit_hourly: int
    last_used_at: Optional[datetime] = None
    created_at: datetime


class ApiKeyCreatedResponse(ApiKeyResponse):
    """Returned only at creation time with the raw key."""
    raw_key: str


class IngestionStatusResponse(BaseModel):
    queued: int = 0
    processing: int = 0
    completed_today: int = 0
    failed_today: int = 0
    total_documents: int = 0
    total_chunks: int = 0
