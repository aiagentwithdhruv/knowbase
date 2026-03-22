"""API key repository."""

from __future__ import annotations

import hashlib
from typing import Any, Dict, Optional

from app.repositories.base_repo import BaseRepository


class ApiKeyRepository(BaseRepository):
    table_name = "api_keys"

    async def get_by_key_hash(self, key_hash: str) -> Optional[Dict[str, Any]]:
        """Look up an API key by its SHA-256 hash."""
        client = await self._client()
        result = (
            await client.table(self.table_name)
            .select("*")
            .eq("key_hash", key_hash)
            .maybe_single()
            .execute()
        )
        return result.data

    @staticmethod
    def hash_key(raw_key: str) -> str:
        return hashlib.sha256(raw_key.encode()).hexdigest()

    async def update_last_used(self, key_id: str, organization_id: str) -> None:
        from datetime import datetime, timezone

        await self.update(
            key_id,
            organization_id,
            {"last_used_at": datetime.now(timezone.utc).isoformat()},
        )


api_key_repo = ApiKeyRepository()
