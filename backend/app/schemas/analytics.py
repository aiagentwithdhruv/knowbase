"""Analytics schemas."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class QueryCount(BaseModel):
    query: str
    count: int


class DashboardResponse(BaseModel):
    period: str
    total_queries: int = 0
    unique_users: int = 0
    queries_resolved: int = 0
    resolution_rate: float = 0.0
    avg_response_time_ms: float = 0.0
    total_documents: int = 0
    total_meetings: int = 0
    total_cost_usd: float = 0.0
    cost_per_query_usd: float = 0.0
    top_queries: List[QueryCount] = []
    zero_result_queries: List[QueryCount] = []


class CostBreakdown(BaseModel):
    model: str
    total_tokens: int = 0
    total_cost_usd: float = 0.0
    query_count: int = 0


class CostAnalyticsResponse(BaseModel):
    period: str
    total_cost_usd: float = 0.0
    breakdown: List[CostBreakdown] = []
    daily_costs: List[Dict[str, Any]] = []


class SearchAnalyticsResponse(BaseModel):
    period: str
    total_searches: int = 0
    avg_results_per_query: float = 0.0
    top_queries: List[QueryCount] = []
    zero_result_queries: List[QueryCount] = []
