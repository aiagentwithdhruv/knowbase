"""User repository."""

from __future__ import annotations

from typing import Any, Dict, Optional

from app.repositories.base_repo import BaseRepository


class UserRepository(BaseRepository):
    table_name = "users"

    async def get_by_email(self, email: str, organization_id: str) -> Optional[Dict[str, Any]]:
        client = await self._client()
        result = (
            await client.table(self.table_name)
            .select("*")
            .eq("email", email)
            .eq("organization_id", organization_id)
            .maybe_single()
            .execute()
        )
        return result.data

    async def get_by_auth_id(self, auth_id: str) -> Optional[Dict[str, Any]]:
        """Look up a user by their Supabase Auth UID."""
        client = await self._client()
        result = (
            await client.table(self.table_name)
            .select("*")
            .eq("id", auth_id)
            .maybe_single()
            .execute()
        )
        return result.data

    async def list_by_org(
        self,
        organization_id: str,
        *,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[list[Dict[str, Any]], int]:
        return await self.list(
            organization_id,
            order_by="created_at",
            ascending=False,
            offset=offset,
            limit=limit,
        )

    async def update_last_login(self, user_id: str, organization_id: str) -> None:
        from datetime import datetime, timezone

        await self.update(
            user_id,
            organization_id,
            {"last_login_at": datetime.now(timezone.utc).isoformat()},
        )


user_repo = UserRepository()
