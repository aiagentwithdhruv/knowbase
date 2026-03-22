"""Feedback routes: submit feedback on AI responses."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.exceptions import BadRequestError, NotFoundError
from app.core.security import CurrentUser, get_current_user, require_role
from app.repositories.feedback_repo import feedback_repo
from app.repositories.message_repo import message_repo
from app.schemas.common import DataResponse
from app.schemas.feedback import FeedbackCreateRequest, FeedbackResponse
from app.services import audit_service

router = APIRouter(prefix="/feedback", tags=["Feedback"])


@router.post("", response_model=DataResponse[FeedbackResponse], status_code=201)
async def submit_feedback(
    body: FeedbackCreateRequest,
    user: CurrentUser = Depends(get_current_user),
):
    # Verify the message exists and get original response
    msg = await message_repo.get_by_id(body.message_id, user.organization_id)
    if not msg:
        raise NotFoundError("Message", body.message_id)

    if msg.get("role") != "assistant":
        raise BadRequestError("Feedback can only be submitted on assistant messages")

    # Check for existing feedback
    existing = await feedback_repo.get_by_message(body.message_id, user.organization_id)
    if existing:
        raise BadRequestError("Feedback already submitted for this message")

    feedback = await feedback_repo.create({
        "organization_id": user.organization_id,
        "message_id": body.message_id,
        "conversation_id": body.conversation_id,
        "feedback_type": body.feedback_type.value,
        "correction_text": body.correction_text,
        "submitted_by": user.id,
        "original_response": msg["content"],
    })

    await audit_service.log_action(
        user.organization_id,
        user.id,
        "feedback.submit",
        resource_type="feedback",
        resource_id=feedback["id"],
        details={
            "feedback_type": body.feedback_type.value,
            "message_id": body.message_id,
        },
    )

    return DataResponse(data=FeedbackResponse(**feedback))


@router.get("/metrics")
async def get_feedback_metrics(
    user: CurrentUser = Depends(require_role("admin")),
):
    metrics = await feedback_repo.get_metrics(user.organization_id)
    return DataResponse(data=metrics)


@router.get("/knowledge-gaps")
async def get_knowledge_gaps(
    user: CurrentUser = Depends(require_role("admin")),
):
    """Get common queries with no or poor results (knowledge gaps)."""
    # Queries with thumbs_down feedback
    from app.integrations.supabase_client import get_supabase_service_client

    client = await get_supabase_service_client()
    result = (
        await client.table("ai_feedback")
        .select("conversation_id, correction_text, original_response")
        .eq("organization_id", user.organization_id)
        .eq("feedback_type", "thumbs_down")
        .order("created_at", desc=True)
        .limit(50)
        .execute()
    )

    gaps = [
        {
            "conversation_id": r.get("conversation_id"),
            "correction_text": r.get("correction_text"),
            "original_response_preview": (r.get("original_response", ""))[:200],
        }
        for r in (result.data or [])
    ]

    return DataResponse(data={"knowledge_gaps": gaps, "total": len(gaps)})
