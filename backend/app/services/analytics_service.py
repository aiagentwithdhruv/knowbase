"""Analytics service: metrics aggregation for dashboard, costs, search."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import structlog

from app.integrations.supabase_client import get_supabase_service_client
from app.repositories.audit_repo import ai_decision_log_repo, audit_log_repo
from app.repositories.document_repo import document_repo
from app.repositories.meeting_repo import meeting_repo

logger = structlog.get_logger(__name__)


async def get_dashboard_metrics(
    organization_id: str,
    *,
    days: int = 30,
) -> Dict[str, Any]:
    """Aggregate dashboard metrics for the given period."""
    client = await get_supabase_service_client()

    since = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    period = f"{since[:10]}/{datetime.now(timezone.utc).strftime('%Y-%m-%d')}"

    # Total queries (chat + search audit logs)
    query_result = (
        await client.table("audit_logs")
        .select("id", count="exact")
        .eq("organization_id", organization_id)
        .in_("action", ["chat.query", "search.query"])
        .gte("created_at", since)
        .execute()
    )
    total_queries = query_result.count or 0

    # Unique users
    user_result = (
        await client.table("audit_logs")
        .select("actor_id")
        .eq("organization_id", organization_id)
        .gte("created_at", since)
        .execute()
    )
    unique_users = len(set(r["actor_id"] for r in (user_result.data or []) if r.get("actor_id")))

    # Documents count
    doc_count = await document_repo.count(organization_id, {"status": "ready"})

    # Meetings count
    meeting_count = await meeting_repo.count(organization_id)

    # Cost aggregation from AI decision logs
    cost_result = (
        await client.table("ai_decision_logs")
        .select("cost_usd, latency_ms")
        .eq("organization_id", organization_id)
        .gte("created_at", since)
        .execute()
    )
    costs = cost_result.data or []
    total_cost = sum(r.get("cost_usd", 0) for r in costs)
    avg_latency = (
        sum(r.get("latency_ms", 0) for r in costs) / len(costs) if costs else 0
    )

    # Feedback for resolution rate
    feedback_result = (
        await client.table("ai_feedback")
        .select("feedback_type", count="exact")
        .eq("organization_id", organization_id)
        .gte("created_at", since)
        .execute()
    )
    feedback_data = feedback_result.data or []
    thumbs_up = sum(1 for f in feedback_data if f.get("feedback_type") == "thumbs_up")
    total_feedback = len(feedback_data)
    resolution_rate = thumbs_up / total_feedback if total_feedback > 0 else 0.85  # Default assumed rate

    return {
        "period": period,
        "total_queries": total_queries,
        "unique_users": unique_users,
        "queries_resolved": round(total_queries * resolution_rate),
        "resolution_rate": round(resolution_rate, 2),
        "avg_response_time_ms": round(avg_latency),
        "total_documents": doc_count,
        "total_meetings": meeting_count,
        "total_cost_usd": round(total_cost, 2),
        "cost_per_query_usd": round(total_cost / total_queries, 4) if total_queries > 0 else 0,
        "top_queries": [],
        "zero_result_queries": [],
    }


async def get_cost_analytics(
    organization_id: str,
    *,
    days: int = 30,
) -> Dict[str, Any]:
    """Get cost breakdown by model."""
    client = await get_supabase_service_client()

    since = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    period = f"{since[:10]}/{datetime.now(timezone.utc).strftime('%Y-%m-%d')}"

    result = (
        await client.table("ai_decision_logs")
        .select("model, cost_usd, input_tokens, output_tokens")
        .eq("organization_id", organization_id)
        .gte("created_at", since)
        .execute()
    )

    data = result.data or []

    # Group by model
    model_stats: Dict[str, Dict[str, Any]] = {}
    for row in data:
        model = row.get("model", "unknown")
        if model not in model_stats:
            model_stats[model] = {"total_tokens": 0, "total_cost_usd": 0, "query_count": 0}
        model_stats[model]["total_tokens"] += row.get("input_tokens", 0) + row.get("output_tokens", 0)
        model_stats[model]["total_cost_usd"] += row.get("cost_usd", 0)
        model_stats[model]["query_count"] += 1

    breakdown = [
        {
            "model": model,
            "total_tokens": stats["total_tokens"],
            "total_cost_usd": round(stats["total_cost_usd"], 4),
            "query_count": stats["query_count"],
        }
        for model, stats in model_stats.items()
    ]

    total_cost = sum(b["total_cost_usd"] for b in breakdown)

    return {
        "period": period,
        "total_cost_usd": round(total_cost, 2),
        "breakdown": breakdown,
        "daily_costs": [],
    }


async def get_search_analytics(
    organization_id: str,
    *,
    days: int = 30,
) -> Dict[str, Any]:
    """Get search analytics."""
    client = await get_supabase_service_client()

    since = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    period = f"{since[:10]}/{datetime.now(timezone.utc).strftime('%Y-%m-%d')}"

    result = (
        await client.table("audit_logs")
        .select("details", count="exact")
        .eq("organization_id", organization_id)
        .eq("action", "search.query")
        .gte("created_at", since)
        .execute()
    )

    total_searches = result.count or 0

    return {
        "period": period,
        "total_searches": total_searches,
        "avg_results_per_query": 0,
        "top_queries": [],
        "zero_result_queries": [],
    }
