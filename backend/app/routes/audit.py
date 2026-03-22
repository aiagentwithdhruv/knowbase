"""Audit routes: audit logs and AI decision logs."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.core.security import CurrentUser, require_role
from app.schemas.common import ListResponse
from app.services import audit_service

router = APIRouter(prefix="/audit", tags=["Audit"])


@router.get("/logs")
async def list_audit_logs(
    actor_id: Optional[str] = Query(None),
    action: Optional[str] = Query(None),
    resource_type: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    user: CurrentUser = Depends(require_role("admin")),
):
    logs, total = await audit_service.get_audit_logs(
        user.organization_id,
        actor_id=actor_id,
        action=action,
        resource_type=resource_type,
        page=page,
        page_size=page_size,
    )
    return ListResponse(
        data=logs,
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/logs/export")
async def export_audit_logs(
    format: str = Query("json", regex="^(json|csv)$"),
    actor_id: Optional[str] = Query(None),
    action: Optional[str] = Query(None),
    resource_type: Optional[str] = Query(None),
    user: CurrentUser = Depends(require_role("admin")),
):
    """Export audit logs in JSON or CSV format."""
    logs, total = await audit_service.get_audit_logs(
        user.organization_id,
        actor_id=actor_id,
        action=action,
        resource_type=resource_type,
        page=1,
        page_size=1000,
    )

    if format == "csv":
        import csv
        import io

        from fastapi.responses import StreamingResponse

        output = io.StringIO()
        if logs:
            writer = csv.DictWriter(output, fieldnames=logs[0].keys())
            writer.writeheader()
            writer.writerows(logs)

        output.seek(0)
        return StreamingResponse(
            iter([output.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=audit_logs.csv"},
        )

    return {"data": logs, "total": total, "message": "ok"}


@router.get("/ai-decisions")
async def list_ai_decisions(
    decision_type: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    user: CurrentUser = Depends(require_role("admin")),
):
    decisions, total = await audit_service.get_ai_decisions(
        user.organization_id,
        decision_type=decision_type,
        page=page,
        page_size=page_size,
    )
    return ListResponse(
        data=decisions,
        total=total,
        page=page,
        page_size=page_size,
    )
