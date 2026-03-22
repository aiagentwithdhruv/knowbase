"""Search route: hybrid semantic + keyword search."""

from __future__ import annotations

import time

from fastapi import APIRouter, Depends

from app.core.security import CurrentUser, get_current_user
from app.schemas.common import DataResponse
from app.schemas.search import SearchRequest, SearchResponse, SearchResult
from app.services import audit_service
from app.services.rag_service import search_and_rerank

router = APIRouter(prefix="/search", tags=["Search"])


@router.post("", response_model=DataResponse[SearchResponse])
async def search(
    body: SearchRequest,
    user: CurrentUser = Depends(get_current_user),
):
    start = time.perf_counter()

    results = await search_and_rerank(
        body.query,
        user.organization_id,
        collection_ids=body.collection_ids,
        top_k=body.top_k * 2,  # Fetch more for reranking
        rerank_top=body.top_k,
    )

    elapsed_ms = round((time.perf_counter() - start) * 1000)

    search_results = [
        SearchResult(
            chunk_id=r.get("id", ""),
            document_id=r.get("document_id", ""),
            document_title=r.get("document_title", ""),
            collection_name=r.get("collection_name"),
            content=r.get("content", ""),
            page=r.get("page"),
            section=r.get("section"),
            relevance_score=r.get("relevance_score", 0.0),
            match_type=r.get("match_type", "hybrid"),
        )
        for r in results
    ]

    # Audit log
    await audit_service.log_action(
        user.organization_id,
        user.id,
        "search.query",
        resource_type="search",
        details={
            "query": body.query,
            "results_count": len(search_results),
            "search_time_ms": elapsed_ms,
            "collection_ids": body.collection_ids,
        },
    )

    return DataResponse(
        data=SearchResponse(
            results=search_results,
            total_results=len(search_results),
            search_time_ms=elapsed_ms,
        )
    )


@router.post("/collections/{collection_id}", response_model=DataResponse[SearchResponse])
async def search_in_collection(
    collection_id: str,
    body: SearchRequest,
    user: CurrentUser = Depends(get_current_user),
):
    """Search within a specific collection."""
    start = time.perf_counter()

    results = await search_and_rerank(
        body.query,
        user.organization_id,
        collection_ids=[collection_id],
        top_k=body.top_k * 2,
        rerank_top=body.top_k,
    )

    elapsed_ms = round((time.perf_counter() - start) * 1000)

    search_results = [
        SearchResult(
            chunk_id=r.get("id", ""),
            document_id=r.get("document_id", ""),
            document_title=r.get("document_title", ""),
            collection_name=r.get("collection_name"),
            content=r.get("content", ""),
            page=r.get("page"),
            section=r.get("section"),
            relevance_score=r.get("relevance_score", 0.0),
            match_type=r.get("match_type", "hybrid"),
        )
        for r in results
    ]

    return DataResponse(
        data=SearchResponse(
            results=search_results,
            total_results=len(search_results),
            search_time_ms=elapsed_ms,
        )
    )
