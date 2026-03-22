"""Search schemas."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class SearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=2000)
    collection_ids: Optional[List[str]] = None
    top_k: int = Field(default=5, ge=1, le=20)
    filters: Optional[Dict[str, Any]] = None


class SearchResult(BaseModel):
    chunk_id: str
    document_id: str
    document_title: str
    collection_name: Optional[str] = None
    content: str
    page: Optional[int] = None
    section: Optional[str] = None
    relevance_score: float
    match_type: str = "hybrid"


class SearchResponse(BaseModel):
    results: List[SearchResult]
    total_results: int
    search_time_ms: int
