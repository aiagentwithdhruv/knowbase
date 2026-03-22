"""Health check endpoints."""

from __future__ import annotations

import time

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.core.security import CurrentUser, require_role

router = APIRouter(tags=["Health"])

_start_time = time.time()


@router.get("/health")
async def health_check(settings: Settings = Depends(get_settings)):
    """Public health check — basic connectivity."""
    components = {}

    # Redis
    try:
        from app.integrations.redis_client import get_redis

        r = await get_redis()
        await r.ping()
        components["redis"] = "healthy"
    except Exception:
        components["redis"] = "unhealthy"

    # Supabase/DB
    try:
        from app.integrations.supabase_client import get_supabase_service_client

        client = await get_supabase_service_client()
        await client.table("organizations").select("id").limit(1).execute()
        components["database"] = "healthy"
    except Exception:
        components["database"] = "unhealthy"

    overall = "healthy" if all(v == "healthy" for v in components.values()) else "degraded"

    return {
        "status": overall,
        "version": settings.APP_VERSION,
        "components": components,
        "uptime_seconds": round(time.time() - _start_time),
    }


@router.get("/health/detailed")
async def detailed_health(
    user: CurrentUser = Depends(require_role("admin")),
    settings: Settings = Depends(get_settings),
):
    """Detailed health check with all components — admin only."""
    components = {}

    # Redis
    try:
        from app.integrations.redis_client import get_redis

        r = await get_redis()
        await r.ping()
        components["redis"] = "healthy"
    except Exception as exc:
        components["redis"] = f"unhealthy: {exc}"

    # Database
    try:
        from app.integrations.supabase_client import get_supabase_service_client

        client = await get_supabase_service_client()
        await client.table("organizations").select("id").limit(1).execute()
        components["database"] = "healthy"
    except Exception as exc:
        components["database"] = f"unhealthy: {exc}"

    # S3
    try:
        from app.integrations.s3_client import get_s3_client

        s3 = get_s3_client()
        s3.head_bucket(Bucket=settings.AWS_S3_BUCKET)
        components["s3"] = "healthy"
    except Exception as exc:
        components["s3"] = f"unhealthy: {exc}"

    # OpenAI
    try:
        from app.integrations.openai_client import get_openai_client

        client = get_openai_client()
        await client.models.list()
        components["openai"] = "healthy"
    except Exception as exc:
        components["openai"] = f"unhealthy: {exc}"

    # Deepgram
    try:
        from app.integrations.deepgram_client import get_deepgram_client

        get_deepgram_client()
        components["deepgram"] = "healthy"
    except Exception as exc:
        components["deepgram"] = f"unhealthy: {exc}"

    overall = "healthy" if all(v == "healthy" for v in components.values()) else "degraded"

    return {
        "status": overall,
        "version": settings.APP_VERSION,
        "environment": settings.APP_ENV,
        "components": components,
        "uptime_seconds": round(time.time() - _start_time),
    }
