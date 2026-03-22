"""FastAPI application entry point for KnowBase."""

from __future__ import annotations

from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.middleware import RequestIdMiddleware


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup/shutdown lifecycle: initialize and cleanup shared resources."""
    settings = get_settings()
    logger = structlog.get_logger(__name__)

    # ── Startup ──────────────────────────────────────────────────────
    logger.info("app_starting", env=settings.APP_ENV, version=settings.APP_VERSION)

    # Initialize Redis
    from app.integrations.redis_client import get_redis
    await get_redis()

    # Initialize Supabase
    from app.integrations.supabase_client import get_supabase_service_client
    await get_supabase_service_client()

    # Initialize OpenAI
    from app.integrations.openai_client import get_openai_client
    get_openai_client()

    # Initialize Sentry (if configured)
    if settings.SENTRY_DSN:
        import sentry_sdk
        from sentry_sdk.integrations.fastapi import FastApiIntegration
        from sentry_sdk.integrations.starlette import StarletteIntegration

        sentry_sdk.init(
            dsn=settings.SENTRY_DSN,
            environment=settings.APP_ENV,
            integrations=[StarletteIntegration(), FastApiIntegration()],
            traces_sample_rate=0.1 if settings.is_production else 1.0,
        )

    logger.info("app_started")

    yield

    # ── Shutdown ─────────────────────────────────────────────────────
    logger.info("app_shutting_down")

    from app.integrations.redis_client import close_redis
    await close_redis()

    from app.integrations.supabase_client import close_supabase_clients
    await close_supabase_clients()

    from app.integrations.openai_client import close_openai_client
    close_openai_client()

    logger.info("app_stopped")


def create_app() -> FastAPI:
    """Factory function to create the FastAPI application."""
    settings = get_settings()

    # Configure structured logging
    structlog.configure(
        processors=[
            structlog.contextvars.merge_contextvars,
            structlog.processors.add_log_level,
            structlog.processors.TimeStamper(fmt="iso"),
            structlog.dev.ConsoleRenderer() if settings.is_development else structlog.processors.JSONRenderer(),
        ],
    )

    app = FastAPI(
        title="KnowBase API",
        description="Enterprise AI Knowledge Copilot",
        version=settings.APP_VERSION,
        lifespan=lifespan,
        docs_url="/docs" if not settings.is_production else None,
        redoc_url="/redoc" if not settings.is_production else None,
    )

    # ── CORS ─────────────────────────────────────────────────────────
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.FRONTEND_URL],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ── Request ID middleware ────────────────────────────────────────
    app.add_middleware(RequestIdMiddleware)

    # ── Exception handlers ───────────────────────────────────────────
    register_exception_handlers(app)

    # ── Register routers ─────────────────────────────────────────────
    from app.routes.health import router as health_router
    from app.routes.auth import router as auth_router
    from app.routes.chat import router as chat_router
    from app.routes.search import router as search_router
    from app.routes.knowledge import router as knowledge_router
    from app.routes.meetings import router as meetings_router
    from app.routes.feedback import router as feedback_router
    from app.routes.admin import router as admin_router
    from app.routes.analytics import router as analytics_router
    from app.routes.audit import router as audit_router

    # Health at root level (no prefix)
    app.include_router(health_router)

    # All other routes under /api/v1
    api_prefix = "/api/v1"
    app.include_router(auth_router, prefix=api_prefix)
    app.include_router(chat_router, prefix=api_prefix)
    app.include_router(search_router, prefix=api_prefix)
    app.include_router(knowledge_router, prefix=api_prefix)
    app.include_router(meetings_router, prefix=api_prefix)
    app.include_router(feedback_router, prefix=api_prefix)
    app.include_router(admin_router, prefix=api_prefix)
    app.include_router(analytics_router, prefix=api_prefix)
    app.include_router(audit_router, prefix=api_prefix)

    return app


app = create_app()
