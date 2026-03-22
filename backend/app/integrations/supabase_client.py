"""Supabase client singleton.

Provides both anon-key client (for auth flows) and service-role client
(for server-side DB operations that bypass RLS).
"""

from __future__ import annotations

from typing import Optional

from supabase import AsyncClient, acreate_client
import structlog

from app.core.config import Settings, get_settings

logger = structlog.get_logger(__name__)

_service_client: Optional[AsyncClient] = None
_anon_client: Optional[AsyncClient] = None


async def get_supabase_service_client(settings: Settings | None = None) -> AsyncClient:
    """Return a Supabase client using the service-role key (bypasses RLS)."""
    global _service_client
    if _service_client is None:
        _settings = settings or get_settings()
        _service_client = await acreate_client(
            _settings.SUPABASE_URL,
            _settings.SUPABASE_SERVICE_ROLE_KEY,
        )
        logger.info("supabase_service_client_initialized")
    return _service_client


async def get_supabase_anon_client(settings: Settings | None = None) -> AsyncClient:
    """Return a Supabase client using the anon key (respects RLS)."""
    global _anon_client
    if _anon_client is None:
        _settings = settings or get_settings()
        _anon_client = await acreate_client(
            _settings.SUPABASE_URL,
            _settings.SUPABASE_ANON_KEY,
        )
        logger.info("supabase_anon_client_initialized")
    return _anon_client


async def close_supabase_clients() -> None:
    """Cleanup on shutdown."""
    global _service_client, _anon_client
    _service_client = None
    _anon_client = None
    logger.info("supabase_clients_closed")
