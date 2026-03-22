"""Redis client for caching and job queues."""

from __future__ import annotations

import json
from typing import Any, Dict, Optional

import redis.asyncio as aioredis
import structlog

from app.core.config import Settings, get_settings

logger = structlog.get_logger(__name__)

_redis: Optional[aioredis.Redis] = None

# Queue names
INGESTION_QUEUE = "knowbase:queue:ingestion"
TRANSCRIPTION_QUEUE = "knowbase:queue:transcription"
SUMMARIZATION_QUEUE = "knowbase:queue:summarization"


async def get_redis(settings: Settings | None = None) -> aioredis.Redis:
    """Return a shared Redis connection."""
    global _redis
    if _redis is None:
        _settings = settings or get_settings()
        _redis = aioredis.from_url(
            _settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
        )
        logger.info("redis_client_initialized")
    return _redis


async def close_redis() -> None:
    """Close the Redis connection on shutdown."""
    global _redis
    if _redis is not None:
        await _redis.close()
        _redis = None
        logger.info("redis_client_closed")


# ── Cache helpers ────────────────────────────────────────────────────────

async def cache_get(key: str) -> Optional[str]:
    """Get a cached value."""
    r = await get_redis()
    return await r.get(key)


async def cache_set(key: str, value: str, ttl_seconds: int = 300) -> None:
    """Set a cached value with TTL."""
    r = await get_redis()
    await r.set(key, value, ex=ttl_seconds)


async def cache_delete(key: str) -> None:
    """Delete a cached key."""
    r = await get_redis()
    await r.delete(key)


# ── Queue helpers ────────────────────────────────────────────────────────

async def enqueue_job(queue: str, job_data: Dict[str, Any]) -> None:
    """Push a job onto a Redis list queue."""
    r = await get_redis()
    await r.rpush(queue, json.dumps(job_data))
    logger.info("job_enqueued", queue=queue, job_id=job_data.get("id"))


async def dequeue_job(queue: str, timeout: int = 5) -> Optional[Dict[str, Any]]:
    """Pop a job from a Redis list queue (blocking)."""
    r = await get_redis()
    result = await r.blpop(queue, timeout=timeout)
    if result:
        _, raw = result
        return json.loads(raw)
    return None


async def get_queue_depth(queue: str) -> int:
    """Get the number of pending jobs in a queue."""
    r = await get_redis()
    return await r.llen(queue)
