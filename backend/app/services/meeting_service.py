"""Meeting service: upload, transcription, summarization, action items."""

from __future__ import annotations

import json
from typing import Any, Dict, List, Optional

import structlog

from app.core.config import get_settings
from app.core.exceptions import NotFoundError
from app.integrations.openai_client import chat_completion
from app.integrations.redis_client import (
    SUMMARIZATION_QUEUE,
    TRANSCRIPTION_QUEUE,
    enqueue_job,
)
from app.integrations.s3_client import upload_file
from app.repositories.action_item_repo import action_item_repo
from app.repositories.meeting_repo import meeting_repo
from app.services import audit_service

logger = structlog.get_logger(__name__)


async def create_meeting(
    organization_id: str,
    user_id: str,
    title: str,
    file_bytes: bytes,
    filename: str,
    content_type: str,
    *,
    collection_id: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
    consent_acknowledged: bool = False,
) -> Dict[str, Any]:
    """Upload a meeting recording, store in S3, queue for processing."""
    # Upload to S3
    s3_key = await upload_file(
        file_bytes,
        organization_id,
        filename,
        content_type=content_type,
        folder="meetings",
    )

    # Create meeting record
    meeting = await meeting_repo.create({
        "organization_id": organization_id,
        "title": title or filename,
        "status": "pending",
        "recording_url": s3_key,
        "file_size_bytes": len(file_bytes),
        "mime_type": content_type,
        "collection_id": collection_id,
        "consent_acknowledged": consent_acknowledged,
        "uploaded_by": user_id,
        "metadata": metadata or {},
    })

    # Queue for transcription
    await enqueue_job(
        TRANSCRIPTION_QUEUE,
        {
            "id": meeting["id"],
            "organization_id": organization_id,
            "type": "transcription",
        },
    )

    await audit_service.log_action(
        organization_id,
        user_id,
        "meeting.upload",
        resource_type="meeting",
        resource_id=meeting["id"],
        details={"title": title, "file_size_bytes": len(file_bytes)},
    )

    return meeting


async def get_meeting(meeting_id: str, organization_id: str) -> Dict[str, Any]:
    """Get meeting with action items."""
    meeting = await meeting_repo.get_by_id(meeting_id, organization_id)
    if not meeting:
        raise NotFoundError("Meeting", meeting_id)

    action_items = await action_item_repo.list_by_meeting(meeting_id, organization_id)
    meeting["action_items"] = action_items

    return meeting


async def list_meetings(
    organization_id: str,
    *,
    status: Optional[str] = None,
    collection_id: Optional[str] = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[List[Dict[str, Any]], int]:
    filters: Dict[str, Any] = {}
    if status:
        filters["status"] = status
    if collection_id:
        filters["collection_id"] = collection_id

    offset = (page - 1) * page_size
    return await meeting_repo.list(
        organization_id,
        filters=filters,
        offset=offset,
        limit=page_size,
    )


async def get_summary(meeting_id: str, organization_id: str) -> Dict[str, Any]:
    """Get the meeting summary with action items."""
    meeting = await get_meeting(meeting_id, organization_id)
    if not meeting.get("summary"):
        raise NotFoundError("Meeting summary", meeting_id)

    return {
        "meeting_id": meeting["id"],
        "summary": meeting["summary"],
        "key_decisions": meeting.get("key_decisions", []),
        "action_items": meeting.get("action_items", []),
        "topics_discussed": meeting.get("topics_discussed", []),
        "duration_seconds": meeting.get("duration_seconds"),
        "model": "gpt-4o",
        "created_at": meeting["updated_at"] or meeting["created_at"],
    }


async def get_action_items(meeting_id: str, organization_id: str) -> List[Dict[str, Any]]:
    return await action_item_repo.list_by_meeting(meeting_id, organization_id)


async def update_action_item(
    item_id: str,
    meeting_id: str,
    organization_id: str,
    updates: Dict[str, Any],
) -> Dict[str, Any]:
    """Update an action item's status or assignee."""
    allowed = {"status", "assignee", "due_date"}
    filtered = {k: v for k, v in updates.items() if k in allowed and v is not None}

    result = await action_item_repo.update(item_id, organization_id, filtered)
    if not result:
        raise NotFoundError("Action item", item_id)
    return result


async def delete_meeting(
    meeting_id: str, organization_id: str, user_id: str
) -> bool:
    success = await meeting_repo.soft_delete(meeting_id, organization_id)
    if not success:
        raise NotFoundError("Meeting", meeting_id)

    await audit_service.log_action(
        organization_id,
        user_id,
        "meeting.delete",
        resource_type="meeting",
        resource_id=meeting_id,
    )
    return True


# ── Summarization (called by worker) ────────────────────────────────────

async def summarize_transcript(
    meeting_id: str,
    organization_id: str,
    transcript: str,
) -> Dict[str, Any]:
    """Generate AI summary, key decisions, action items from transcript."""
    settings = get_settings()

    await meeting_repo.update_status(meeting_id, organization_id, "summarizing")

    system_prompt = (
        "You are an AI assistant that summarizes meeting transcripts. "
        "Provide a structured summary in JSON format with these fields:\n"
        '- "summary": A concise paragraph summary of the meeting\n'
        '- "key_decisions": Array of decision strings\n'
        '- "action_items": Array of objects with "text", "assignee" (if mentioned), "status" (always "pending")\n'
        '- "topics_discussed": Array of topic strings\n'
        "Be concise and factual. Only include information from the transcript."
    )

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"Summarize this meeting transcript:\n\n{transcript[:15000]}"},
    ]

    try:
        response = await chat_completion(
            messages,
            model=settings.CHAT_MODEL,
            temperature=0.2,
            max_tokens=2048,
        )

        content = response["content"]

        # Parse JSON from response
        parsed = _parse_summary_json(content)

        summary = parsed.get("summary", content)
        key_decisions = parsed.get("key_decisions", [])
        action_items_raw = parsed.get("action_items", [])
        topics = parsed.get("topics_discussed", [])

        # Update meeting record
        await meeting_repo.set_summary(
            meeting_id,
            organization_id,
            summary=summary,
            key_decisions=key_decisions,
            topics_discussed=topics,
        )

        # Create action item records
        ai_items = []
        for item in action_items_raw:
            ai_items.append({
                "organization_id": organization_id,
                "meeting_id": meeting_id,
                "text": item.get("text", str(item)),
                "assignee": item.get("assignee"),
                "status": "pending",
            })
        if ai_items:
            await action_item_repo.create_many(ai_items)

        await meeting_repo.update_status(meeting_id, organization_id, "ready")

        # Cost tracking
        input_tokens = response.get("input_tokens", 0)
        output_tokens = response.get("output_tokens", 0)
        cost_usd = (input_tokens * 2.5 / 1_000_000) + (output_tokens * 10.0 / 1_000_000)

        await audit_service.log_ai_decision(
            organization_id,
            decision_type="meeting_summary",
            model=response.get("model", settings.CHAT_MODEL),
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            cost_usd=round(cost_usd, 6),
            latency_ms=0,
            meeting_id=meeting_id,
        )

        logger.info("meeting_summarized", meeting_id=meeting_id, action_items=len(ai_items))

        return {
            "summary": summary,
            "key_decisions": key_decisions,
            "action_items": ai_items,
            "topics_discussed": topics,
        }

    except Exception as exc:
        error_msg = str(exc)[:500]
        await meeting_repo.update_status(
            meeting_id, organization_id, "failed", error_message=error_msg
        )
        logger.error("summarization_failed", meeting_id=meeting_id, error=error_msg)
        raise


def _parse_summary_json(content: str) -> Dict[str, Any]:
    """Extract JSON from LLM response (handles markdown code blocks)."""
    import re

    # Try to find JSON in code blocks
    json_match = re.search(r"```(?:json)?\s*\n?(.*?)\n?```", content, re.DOTALL)
    if json_match:
        try:
            return json.loads(json_match.group(1))
        except json.JSONDecodeError:
            pass

    # Try parsing the whole content as JSON
    try:
        return json.loads(content)
    except json.JSONDecodeError:
        # Return content as plain summary
        return {"summary": content}


async def queue_summarization(meeting_id: str, organization_id: str) -> None:
    """Queue a meeting for summarization."""
    await enqueue_job(
        SUMMARIZATION_QUEUE,
        {
            "id": meeting_id,
            "organization_id": organization_id,
            "type": "summarization",
        },
    )
