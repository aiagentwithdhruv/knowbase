"""Application configuration via pydantic-settings.

All environment variables are validated at startup. Missing required
vars will cause an immediate, descriptive error before the app serves
any traffic.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Optional

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central configuration — every env var lives here."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── App ──────────────────────────────────────────────────────────────
    APP_ENV: str = Field(default="development", description="development | staging | production")
    APP_VERSION: str = Field(default="1.0.0")
    FRONTEND_URL: str = Field(default="http://localhost:3000")
    API_BASE_URL: str = Field(default="http://localhost:8000")

    # ── Supabase ─────────────────────────────────────────────────────────
    SUPABASE_URL: str
    SUPABASE_ANON_KEY: str
    SUPABASE_SERVICE_ROLE_KEY: str
    DATABASE_URL: str

    # ── Auth ─────────────────────────────────────────────────────────────
    JWT_SECRET: str
    JWT_ALGORITHM: str = Field(default="HS256")
    JWT_EXPIRY_MINUTES: int = Field(default=60)

    # ── OpenAI ───────────────────────────────────────────────────────────
    OPENAI_API_KEY: str
    CHAT_MODEL: str = Field(default="gpt-4o")
    EMBEDDING_MODEL: str = Field(default="text-embedding-3-small")
    EMBEDDING_DIMENSIONS: int = Field(default=1536)

    # ── Deepgram ─────────────────────────────────────────────────────────
    DEEPGRAM_API_KEY: str

    # ── Redis ────────────────────────────────────────────────────────────
    REDIS_URL: str = Field(default="redis://localhost:6379/0")

    # ── AWS / S3 ─────────────────────────────────────────────────────────
    AWS_S3_BUCKET: str
    AWS_ACCESS_KEY_ID: str
    AWS_SECRET_ACCESS_KEY: str
    AWS_REGION: str = Field(default="us-east-1")

    # ── RAG ──────────────────────────────────────────────────────────────
    CHUNK_SIZE: int = Field(default=1024)
    CHUNK_OVERLAP: int = Field(default=200)
    HYBRID_WEIGHT_VECTOR: float = Field(default=0.6)
    HYBRID_WEIGHT_KEYWORD: float = Field(default=0.4)
    TOP_K: int = Field(default=10)
    RERANK_TOP: int = Field(default=5)

    # ── Sentry (optional) ────────────────────────────────────────────────
    SENTRY_DSN: Optional[str] = Field(default=None)

    @property
    def is_production(self) -> bool:
        return self.APP_ENV == "production"

    @property
    def is_development(self) -> bool:
        return self.APP_ENV == "development"


@lru_cache
def get_settings() -> Settings:
    """Singleton settings instance — cached after first call."""
    return Settings()  # type: ignore[call-arg]
