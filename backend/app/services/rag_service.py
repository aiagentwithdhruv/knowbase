"""RAG service: embedding, hybrid search (vector + BM25), reranking, context assembly."""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional

import numpy as np
import structlog

from app.core.config import get_settings
from app.integrations.openai_client import embed_text
from app.repositories.chunk_repo import chunk_repo
from app.repositories.document_repo import document_repo

logger = structlog.get_logger(__name__)


async def embed_query(query: str) -> List[float]:
    """Embed a user query for retrieval."""
    return await embed_text(query)


async def hybrid_search(
    query: str,
    organization_id: str,
    *,
    collection_ids: Optional[List[str]] = None,
    top_k: int = 10,
) -> List[Dict[str, Any]]:
    """Perform hybrid search: vector similarity + BM25 keyword, then merge.

    Returns ranked list of chunk results with relevance scores.
    """
    settings = get_settings()
    start = time.perf_counter()

    # 1. Embed the query
    query_embedding = await embed_query(query)

    # 2. Vector search
    vector_results = await chunk_repo.vector_search(
        query_embedding,
        organization_id,
        top_k=top_k,
        collection_ids=collection_ids,
    )

    # 3. Keyword (BM25) search
    keyword_results = await chunk_repo.keyword_search(
        query,
        organization_id,
        top_k=top_k,
        collection_ids=collection_ids,
    )

    # 4. Merge with weighted scoring
    merged = _merge_results(
        vector_results,
        keyword_results,
        vector_weight=settings.HYBRID_WEIGHT_VECTOR,
        keyword_weight=settings.HYBRID_WEIGHT_KEYWORD,
    )

    elapsed_ms = round((time.perf_counter() - start) * 1000)
    logger.info(
        "hybrid_search_complete",
        query_length=len(query),
        vector_count=len(vector_results),
        keyword_count=len(keyword_results),
        merged_count=len(merged),
        elapsed_ms=elapsed_ms,
    )

    return merged


async def rerank(
    results: List[Dict[str, Any]], top_n: int = 5
) -> List[Dict[str, Any]]:
    """Re-rank search results to top_n.

    For MVP, uses score-based sorting. Post-MVP, integrate a cross-encoder
    reranker (e.g., Cohere, Jina) for better quality.
    """
    sorted_results = sorted(results, key=lambda x: x.get("relevance_score", 0), reverse=True)
    return sorted_results[:top_n]


async def search_and_rerank(
    query: str,
    organization_id: str,
    *,
    collection_ids: Optional[List[str]] = None,
    top_k: int = 10,
    rerank_top: int = 5,
) -> List[Dict[str, Any]]:
    """Full search pipeline: hybrid search, then rerank."""
    settings = get_settings()
    _top_k = top_k or settings.TOP_K
    _rerank_top = rerank_top or settings.RERANK_TOP

    results = await hybrid_search(
        query,
        organization_id,
        collection_ids=collection_ids,
        top_k=_top_k,
    )

    reranked = await rerank(results, top_n=_rerank_top)

    # Enrich with document metadata
    enriched = await _enrich_with_document_info(reranked, organization_id)

    return enriched


async def assemble_context(
    chunks: List[Dict[str, Any]],
    query: str,
    system_prompt: Optional[str] = None,
) -> List[Dict[str, str]]:
    """Assemble the LLM context from retrieved chunks and the user query.

    Returns a list of messages ready for chat completion.
    """
    default_system = (
        "You are KnowBase, an enterprise knowledge assistant. "
        "Answer questions accurately based on the provided context. "
        "Always cite your sources. If the context does not contain "
        "enough information to answer, say so clearly. "
        "Never make up information not supported by the context."
    )

    context_parts: List[str] = []
    for i, chunk in enumerate(chunks, 1):
        source = chunk.get("document_title", "Unknown")
        page = chunk.get("page", "")
        section = chunk.get("section", "")
        source_info = f"[Source {i}: {source}"
        if page:
            source_info += f", Page {page}"
        if section:
            source_info += f", Section: {section}"
        source_info += "]"

        context_parts.append(f"{source_info}\n{chunk.get('content', '')}")

    context_text = "\n\n---\n\n".join(context_parts)

    messages = [
        {"role": "system", "content": system_prompt or default_system},
    ]

    if context_parts:
        messages.append(
            {
                "role": "system",
                "content": f"Retrieved context:\n\n{context_text}",
            }
        )

    messages.append({"role": "user", "content": query})

    return messages


# ── Private helpers ──────────────────────────────────────────────────────

def _merge_results(
    vector_results: List[Dict[str, Any]],
    keyword_results: List[Dict[str, Any]],
    vector_weight: float = 0.6,
    keyword_weight: float = 0.4,
) -> List[Dict[str, Any]]:
    """Merge vector and keyword results with Reciprocal Rank Fusion."""
    scores: Dict[str, float] = {}
    chunks: Dict[str, Dict[str, Any]] = {}

    k = 60  # RRF constant

    # Score vector results
    for rank, result in enumerate(vector_results):
        chunk_id = result.get("id", "")
        rrf_score = vector_weight / (k + rank + 1)
        scores[chunk_id] = scores.get(chunk_id, 0) + rrf_score
        if chunk_id not in chunks:
            result["match_type"] = "vector"
            chunks[chunk_id] = result

    # Score keyword results
    for rank, result in enumerate(keyword_results):
        chunk_id = result.get("id", "")
        rrf_score = keyword_weight / (k + rank + 1)
        scores[chunk_id] = scores.get(chunk_id, 0) + rrf_score
        if chunk_id not in chunks:
            result["match_type"] = "keyword"
            chunks[chunk_id] = result
        elif chunks[chunk_id]["match_type"] == "vector":
            chunks[chunk_id]["match_type"] = "hybrid"

    # Build merged list sorted by combined score
    merged: List[Dict[str, Any]] = []
    for chunk_id, score in sorted(scores.items(), key=lambda x: x[1], reverse=True):
        chunk = chunks[chunk_id].copy()
        chunk["relevance_score"] = round(score, 4)
        merged.append(chunk)

    return merged


async def _enrich_with_document_info(
    results: List[Dict[str, Any]], organization_id: str
) -> List[Dict[str, Any]]:
    """Add document title and collection name to each search result."""
    doc_cache: Dict[str, Dict[str, Any]] = {}

    for result in results:
        doc_id = result.get("document_id")
        if not doc_id:
            continue

        if doc_id not in doc_cache:
            doc = await document_repo.get_by_id(doc_id, organization_id)
            doc_cache[doc_id] = doc or {}

        doc = doc_cache[doc_id]
        result["document_title"] = doc.get("title", "Unknown")
        result["collection_id"] = doc.get("collection_id")

    return results
