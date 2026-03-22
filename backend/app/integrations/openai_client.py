"""Async OpenAI client for chat completions and embeddings."""

from __future__ import annotations

from typing import Any, AsyncGenerator, Dict, List, Optional

from openai import AsyncOpenAI
import structlog

from app.core.config import Settings, get_settings
from app.core.exceptions import ExternalServiceError

logger = structlog.get_logger(__name__)

_client: Optional[AsyncOpenAI] = None


def get_openai_client(settings: Settings | None = None) -> AsyncOpenAI:
    """Return or create the singleton OpenAI async client."""
    global _client
    if _client is None:
        _settings = settings or get_settings()
        _client = AsyncOpenAI(api_key=_settings.OPENAI_API_KEY)
        logger.info("openai_client_initialized")
    return _client


def close_openai_client() -> None:
    """Cleanup on shutdown."""
    global _client
    _client = None
    logger.info("openai_client_closed")


# ── Chat completions ────────────────────────────────────────────────────

async def chat_completion(
    messages: List[Dict[str, str]],
    model: str | None = None,
    temperature: float = 0.3,
    max_tokens: int = 2048,
) -> Dict[str, Any]:
    """Non-streaming chat completion. Returns full response dict."""
    settings = get_settings()
    _model = model or settings.CHAT_MODEL
    client = get_openai_client()

    try:
        response = await client.chat.completions.create(
            model=_model,
            messages=messages,  # type: ignore[arg-type]
            temperature=temperature,
            max_tokens=max_tokens,
        )
        choice = response.choices[0]
        usage = response.usage

        return {
            "content": choice.message.content or "",
            "model": response.model,
            "input_tokens": usage.prompt_tokens if usage else 0,
            "output_tokens": usage.completion_tokens if usage else 0,
            "total_tokens": usage.total_tokens if usage else 0,
            "finish_reason": choice.finish_reason,
        }
    except Exception as exc:
        logger.error("openai_chat_error", error=str(exc))
        raise ExternalServiceError("OpenAI", str(exc))


async def chat_completion_stream(
    messages: List[Dict[str, str]],
    model: str | None = None,
    temperature: float = 0.3,
    max_tokens: int = 2048,
) -> AsyncGenerator[str, None]:
    """Streaming chat completion. Yields content chunks as strings."""
    settings = get_settings()
    _model = model or settings.CHAT_MODEL
    client = get_openai_client()

    try:
        stream = await client.chat.completions.create(
            model=_model,
            messages=messages,  # type: ignore[arg-type]
            temperature=temperature,
            max_tokens=max_tokens,
            stream=True,
        )

        async for chunk in stream:
            if chunk.choices and chunk.choices[0].delta.content:
                yield chunk.choices[0].delta.content

    except Exception as exc:
        logger.error("openai_stream_error", error=str(exc))
        raise ExternalServiceError("OpenAI", str(exc))


# ── Embeddings ───────────────────────────────────────────────────────────

async def embed_text(text: str, model: str | None = None) -> List[float]:
    """Embed a single text string. Returns the embedding vector."""
    settings = get_settings()
    _model = model or settings.EMBEDDING_MODEL
    client = get_openai_client()

    try:
        response = await client.embeddings.create(
            model=_model,
            input=text,
            dimensions=settings.EMBEDDING_DIMENSIONS,
        )
        return response.data[0].embedding
    except Exception as exc:
        logger.error("openai_embed_error", error=str(exc))
        raise ExternalServiceError("OpenAI", str(exc))


async def embed_texts(texts: List[str], model: str | None = None) -> List[List[float]]:
    """Batch-embed multiple texts. Returns list of embedding vectors."""
    if not texts:
        return []

    settings = get_settings()
    _model = model or settings.EMBEDDING_MODEL
    client = get_openai_client()

    # OpenAI API accepts up to ~2048 inputs per call; batch if needed
    batch_size = 512
    all_embeddings: List[List[float]] = []

    try:
        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            response = await client.embeddings.create(
                model=_model,
                input=batch,
                dimensions=settings.EMBEDDING_DIMENSIONS,
            )
            # Sort by index to preserve order
            sorted_data = sorted(response.data, key=lambda x: x.index)
            all_embeddings.extend([d.embedding for d in sorted_data])

        return all_embeddings
    except Exception as exc:
        logger.error("openai_batch_embed_error", error=str(exc))
        raise ExternalServiceError("OpenAI", str(exc))
