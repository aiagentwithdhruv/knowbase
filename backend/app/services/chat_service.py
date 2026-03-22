"""Chat service: conversation management, LLM orchestration with streaming."""

from __future__ import annotations

import time
from typing import Any, AsyncGenerator, Dict, List, Optional

import structlog

from app.core.config import get_settings
from app.core.exceptions import NotFoundError
from app.integrations.openai_client import chat_completion, chat_completion_stream
from app.repositories.conversation_repo import conversation_repo
from app.repositories.message_repo import message_repo
from app.schemas.chat import Citation
from app.services import audit_service
from app.services.rag_service import assemble_context, search_and_rerank

logger = structlog.get_logger(__name__)


# ── Conversation CRUD ────────────────────────────────────────────────────

async def create_conversation(
    user_id: str,
    organization_id: str,
    title: Optional[str] = None,
) -> Dict[str, Any]:
    """Create a new conversation."""
    data = {
        "organization_id": organization_id,
        "user_id": user_id,
        "title": title,
        "status": "active",
        "message_count": 0,
    }
    return await conversation_repo.create(data)


async def get_conversation(
    conversation_id: str,
    organization_id: str,
) -> Dict[str, Any]:
    """Get a conversation with validation."""
    conv = await conversation_repo.get_by_id(conversation_id, organization_id)
    if not conv:
        raise NotFoundError("Conversation", conversation_id)
    return conv


async def list_conversations(
    user_id: str,
    organization_id: str,
    page: int = 1,
    page_size: int = 20,
) -> tuple[List[Dict[str, Any]], int]:
    offset = (page - 1) * page_size
    return await conversation_repo.list_by_user(
        user_id, organization_id, offset=offset, limit=page_size
    )


async def delete_conversation(
    conversation_id: str,
    organization_id: str,
    user_id: str,
) -> bool:
    """Soft-delete a conversation."""
    success = await conversation_repo.soft_delete(conversation_id, organization_id)
    if not success:
        raise NotFoundError("Conversation", conversation_id)

    await audit_service.log_action(
        organization_id,
        user_id,
        "conversation.delete",
        resource_type="conversation",
        resource_id=conversation_id,
    )
    return True


async def get_messages(
    conversation_id: str,
    organization_id: str,
    page: int = 1,
    page_size: int = 50,
) -> tuple[List[Dict[str, Any]], int]:
    offset = (page - 1) * page_size
    return await message_repo.list_by_conversation(
        conversation_id, organization_id, offset=offset, limit=page_size
    )


# ── Chat completion (synchronous REST) ──────────────────────────────────

async def chat_complete(
    conversation_id: str,
    organization_id: str,
    user_id: str,
    message: str,
    collection_ids: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Synchronous chat completion: save message, RAG, generate, save response."""
    settings = get_settings()
    start = time.perf_counter()

    # Ensure conversation exists
    await get_conversation(conversation_id, organization_id)

    # Save user message
    user_msg = await message_repo.create({
        "organization_id": organization_id,
        "conversation_id": conversation_id,
        "role": "user",
        "content": message,
    })
    await conversation_repo.increment_message_count(conversation_id, organization_id)

    # Auto-generate title from first message
    conv = await conversation_repo.get_by_id(conversation_id, organization_id)
    if conv and not conv.get("title") and conv.get("message_count", 0) <= 1:
        title = message[:100].strip()
        await conversation_repo.update(conversation_id, organization_id, {"title": title})

    # RAG search
    chunks = await search_and_rerank(
        message,
        organization_id,
        collection_ids=collection_ids,
    )

    # Build context
    llm_messages = await assemble_context(chunks, message)

    # Add conversation history
    history = await message_repo.get_recent_messages(
        conversation_id, organization_id, limit=6
    )
    for hist_msg in history[:-1]:  # Exclude the message we just saved
        llm_messages.insert(-1, {
            "role": hist_msg["role"],
            "content": hist_msg["content"],
        })

    # Generate response
    response = await chat_completion(
        llm_messages,
        model=settings.CHAT_MODEL,
        temperature=0.3,
        max_tokens=2048,
    )

    latency_ms = round((time.perf_counter() - start) * 1000)

    # Build citations
    citations = _build_citations(chunks)

    # Estimate cost (GPT-4o pricing: $2.50/1M input, $10/1M output)
    input_tokens = response.get("input_tokens", 0)
    output_tokens = response.get("output_tokens", 0)
    cost_usd = (input_tokens * 2.5 / 1_000_000) + (output_tokens * 10.0 / 1_000_000)

    # Save assistant message
    assistant_msg = await message_repo.create({
        "organization_id": organization_id,
        "conversation_id": conversation_id,
        "role": "assistant",
        "content": response["content"],
        "citations": [c.model_dump() for c in citations],
        "tokens_used": response.get("total_tokens", 0),
        "model": response.get("model", settings.CHAT_MODEL),
        "latency_ms": latency_ms,
        "cost_usd": round(cost_usd, 6),
    })
    await conversation_repo.increment_message_count(conversation_id, organization_id)

    # Audit log
    await audit_service.log_ai_decision(
        organization_id,
        decision_type="chat_response",
        model=response.get("model", settings.CHAT_MODEL),
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        cost_usd=round(cost_usd, 6),
        latency_ms=latency_ms,
        conversation_id=conversation_id,
        message_id=assistant_msg["id"],
        chunks_used=len(chunks),
    )

    await audit_service.log_action(
        organization_id,
        user_id,
        "chat.query",
        resource_type="conversation",
        resource_id=conversation_id,
        details={
            "query_length": len(message),
            "chunks_used": len(chunks),
            "response_tokens": response.get("total_tokens", 0),
            "latency_ms": latency_ms,
        },
    )

    return {
        "message_id": assistant_msg["id"],
        "content": response["content"],
        "citations": [c.model_dump() for c in citations],
        "tokens_used": response.get("total_tokens", 0),
        "model": response.get("model", settings.CHAT_MODEL),
        "latency_ms": latency_ms,
    }


# ── Streaming chat (for WebSocket) ──────────────────────────────────────

async def chat_stream(
    conversation_id: str,
    organization_id: str,
    user_id: str,
    message: str,
    collection_ids: Optional[List[str]] = None,
) -> AsyncGenerator[Dict[str, Any], None]:
    """Streaming chat: yields chunks, citations, and done message.

    Yields dicts with type: "chunk", "citations", or "done".
    """
    settings = get_settings()
    start = time.perf_counter()

    # Save user message
    user_msg = await message_repo.create({
        "organization_id": organization_id,
        "conversation_id": conversation_id,
        "role": "user",
        "content": message,
    })
    await conversation_repo.increment_message_count(conversation_id, organization_id)

    # Auto-title
    conv = await conversation_repo.get_by_id(conversation_id, organization_id)
    if conv and not conv.get("title") and conv.get("message_count", 0) <= 1:
        title = message[:100].strip()
        await conversation_repo.update(conversation_id, organization_id, {"title": title})

    # RAG
    chunks = await search_and_rerank(
        message,
        organization_id,
        collection_ids=collection_ids,
    )

    # Build context
    llm_messages = await assemble_context(chunks, message)

    # History
    history = await message_repo.get_recent_messages(
        conversation_id, organization_id, limit=6
    )
    for hist_msg in history[:-1]:
        llm_messages.insert(-1, {
            "role": hist_msg["role"],
            "content": hist_msg["content"],
        })

    # Stream response
    full_content = ""
    chunk_index = 0

    async for text_chunk in chat_completion_stream(
        llm_messages,
        model=settings.CHAT_MODEL,
        temperature=0.3,
        max_tokens=2048,
    ):
        full_content += text_chunk
        yield {"type": "chunk", "content": text_chunk, "index": chunk_index}
        chunk_index += 1

    # Send citations
    citations = _build_citations(chunks)
    if citations:
        yield {
            "type": "citations",
            "sources": [c.model_dump() for c in citations],
        }

    latency_ms = round((time.perf_counter() - start) * 1000)

    # Estimate tokens and cost
    import tiktoken
    enc = tiktoken.encoding_for_model("gpt-4o")
    output_tokens = len(enc.encode(full_content))
    input_tokens = sum(len(enc.encode(m["content"])) for m in llm_messages)
    total_tokens = input_tokens + output_tokens
    cost_usd = (input_tokens * 2.5 / 1_000_000) + (output_tokens * 10.0 / 1_000_000)

    # Save assistant message
    assistant_msg = await message_repo.create({
        "organization_id": organization_id,
        "conversation_id": conversation_id,
        "role": "assistant",
        "content": full_content,
        "citations": [c.model_dump() for c in citations],
        "tokens_used": total_tokens,
        "model": settings.CHAT_MODEL,
        "latency_ms": latency_ms,
        "cost_usd": round(cost_usd, 6),
    })
    await conversation_repo.increment_message_count(conversation_id, organization_id)

    yield {
        "type": "done",
        "message_id": assistant_msg["id"],
        "tokens_used": total_tokens,
        "latency_ms": latency_ms,
    }

    # Audit (fire-and-forget)
    await audit_service.log_ai_decision(
        organization_id,
        decision_type="chat_response",
        model=settings.CHAT_MODEL,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        cost_usd=round(cost_usd, 6),
        latency_ms=latency_ms,
        conversation_id=conversation_id,
        message_id=assistant_msg["id"],
        chunks_used=len(chunks),
    )


# ── Helpers ──────────────────────────────────────────────────────────────

def _build_citations(chunks: List[Dict[str, Any]]) -> List[Citation]:
    """Build citation objects from search result chunks."""
    citations: List[Citation] = []
    seen_docs: set = set()

    for chunk in chunks:
        doc_id = chunk.get("document_id", "")
        if doc_id in seen_docs:
            continue
        seen_docs.add(doc_id)

        citations.append(Citation(
            document_id=doc_id,
            title=chunk.get("document_title", "Unknown"),
            page=chunk.get("page"),
            section=chunk.get("section"),
            chunk_id=chunk.get("id"),
            relevance_score=chunk.get("relevance_score"),
        ))

    return citations
