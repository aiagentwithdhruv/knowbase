"""Analytics routes: dashboard, search, costs."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.core.security import CurrentUser, require_role
from app.schemas.analytics import CostAnalyticsResponse, DashboardResponse, SearchAnalyticsResponse
from app.schemas.common import DataResponse
from app.services import analytics_service

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/dashboard", response_model=DataResponse[DashboardResponse])
async def get_dashboard(
    days: int = Query(30, ge=1, le=365),
    user: CurrentUser = Depends(require_role("admin", "department_head")),
):
    metrics = await analytics_service.get_dashboard_metrics(
        user.organization_id, days=days
    )
    return DataResponse(data=DashboardResponse(**metrics))


@router.get("/search", response_model=DataResponse[SearchAnalyticsResponse])
async def get_search_analytics(
    days: int = Query(30, ge=1, le=365),
    user: CurrentUser = Depends(require_role("admin", "department_head")),
):
    metrics = await analytics_service.get_search_analytics(
        user.organization_id, days=days
    )
    return DataResponse(data=SearchAnalyticsResponse(**metrics))


@router.get("/costs", response_model=DataResponse[CostAnalyticsResponse])
async def get_cost_analytics(
    days: int = Query(30, ge=1, le=365),
    user: CurrentUser = Depends(require_role("admin")),
):
    metrics = await analytics_service.get_cost_analytics(
        user.organization_id, days=days
    )
    return DataResponse(data=CostAnalyticsResponse(**metrics))
