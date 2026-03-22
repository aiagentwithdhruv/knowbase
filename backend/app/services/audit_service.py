"""Audit service: structured logging of all actions and AI decisions."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

import structlog

from app.repositories.audit_repo import ai_decision_log_repo, audit_log_repo

logger = structlog.get_logger(__name__)


async def log_action(
    organization_id: str,
    actor_id: Optional[str],
    action: str,
    *,
    resource_type: Optional[str] = None,
    resource_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
    ip: Optional[str] = None,
) -> Dict[str, Any]:
    """Create an audit log entry."""
    entry = {
        "organization_id": organization_id,
        "actor_id": actor_id,
        "action": action,
        "resource_type": resource_type,
        "resource_id": resource_id,
        "details": details or {},
        "ip": ip,
    }
    result = await audit_log_repo.create(entry)
    logger.info("audit_logged", action=action, actor_id=actor_id, resource_type=resource_type)
    return result


async def log_ai_decision(
    organization_id: str,
    decision_type: str,
    model: str,
    input_tokens: int,
    output_tokens: int,
    cost_usd: float,
    latency_ms: int,
    *,
    conversation_id: Optional[str] = None,
    message_id: Optional[str] = None,
    meeting_id: Optional[str] = None,
    chunks_used: Optional[int] = None,
    confidence: Optional[float] = None,
    success: bool = True,
    error: Optional[str] = None,
) -> Dict[str, Any]:
    """Log an AI decision for audit and cost tracking."""
    entry = {
        "organization_id": organization_id,
        "decision_type": decision_type,
        "model": model,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "cost_usd": cost_usd,
        "latency_ms": latency_ms,
        "conversation_id": conversation_id,
        "message_id": message_id,
        "meeting_id": meeting_id,
        "chunks_used": chunks_used,
        "confidence": confidence,
        "success": success,
        "error": error,
    }
    result = await ai_decision_log_repo.create(entry)
    logger.info(
        "ai_decision_logged",
        decision_type=decision_type,
        model=model,
        cost_usd=cost_usd,
    )
    return result


async def get_audit_logs(
    organization_id: str,
    *,
    actor_id: Optional[str] = None,
    action: Optional[str] = None,
    resource_type: Optional[str] = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[List[Dict[str, Any]], int]:
    """Get paginated audit logs."""
    offset = (page - 1) * page_size
    return await audit_log_repo.list_filtered(
        organization_id,
        actor_id=actor_id,
        action=action,
        resource_type=resource_type,
        offset=offset,
        limit=page_size,
    )


async def get_ai_decisions(
    organization_id: str,
    *,
    decision_type: Optional[str] = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[List[Dict[str, Any]], int]:
    """Get paginated AI decision logs."""
    offset = (page - 1) * page_size
    return await ai_decision_log_repo.list_filtered(
        organization_id,
        decision_type=decision_type,
        offset=offset,
        limit=page_size,
    )
