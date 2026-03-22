"""Audit log and AI decision log repositories."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.repositories.base_repo import BaseRepository


class AuditLogRepository(BaseRepository):
    table_name = "audit_logs"

    async def list_filtered(
        self,
        organization_id: str,
        *,
        actor_id: Optional[str] = None,
        action: Optional[str] = None,
        resource_type: Optional[str] = None,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[List[Dict[str, Any]], int]:
        filters: Dict[str, Any] = {}
        if actor_id:
            filters["actor_id"] = actor_id
        if action:
            filters["action"] = action
        if resource_type:
            filters["resource_type"] = resource_type

        return await self.list(
            organization_id,
            filters=filters,
            order_by="created_at",
            ascending=False,
            offset=offset,
            limit=limit,
        )


class AIDecisionLogRepository(BaseRepository):
    table_name = "ai_decision_logs"

    async def list_filtered(
        self,
        organization_id: str,
        *,
        decision_type: Optional[str] = None,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[List[Dict[str, Any]], int]:
        filters: Dict[str, Any] = {}
        if decision_type:
            filters["decision_type"] = decision_type

        return await self.list(
            organization_id,
            filters=filters,
            order_by="created_at",
            ascending=False,
            offset=offset,
            limit=limit,
        )


audit_log_repo = AuditLogRepository()
ai_decision_log_repo = AIDecisionLogRepository()
