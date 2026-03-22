"""Meeting routes: upload, summaries, action items."""

from __future__ import annotations

import json
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile

from app.core.exceptions import BadRequestError
from app.core.security import CurrentUser, get_current_user, require_role
from app.schemas.common import DataResponse, ListResponse
from app.schemas.meetings import (
    ActionItemResponse,
    ActionItemUpdateRequest,
    MeetingResponse,
    MeetingSummaryResponse,
)
from app.services import meeting_service

router = APIRouter(prefix="/meetings", tags=["Meetings"])

ALLOWED_AUDIO_TYPES = {
    "audio/mpeg",
    "audio/mp3",
    "audio/mp4",
    "audio/wav",
    "audio/webm",
    "video/mp4",
    "video/webm",
}


@router.get("", response_model=ListResponse[MeetingResponse])
async def list_meetings(
    status: Optional[str] = Query(None),
    collection_id: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    user: CurrentUser = Depends(get_current_user),
):
    meetings, total = await meeting_service.list_meetings(
        user.organization_id,
        status=status,
        collection_id=collection_id,
        page=page,
        page_size=page_size,
    )
    return ListResponse(
        data=[MeetingResponse(**m) for m in meetings],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{meeting_id}", response_model=DataResponse[MeetingResponse])
async def get_meeting(
    meeting_id: str,
    user: CurrentUser = Depends(get_current_user),
):
    meeting = await meeting_service.get_meeting(meeting_id, user.organization_id)
    return DataResponse(data=MeetingResponse(**meeting))


@router.post("", response_model=DataResponse[MeetingResponse], status_code=201)
async def upload_meeting(
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    collection_id: Optional[str] = Form(None),
    metadata: Optional[str] = Form(None),
    consent_acknowledged: bool = Form(False),
    user: CurrentUser = Depends(get_current_user),
):
    content_type = file.content_type or "application/octet-stream"
    if content_type not in ALLOWED_AUDIO_TYPES:
        raise BadRequestError(
            f"Unsupported audio type: {content_type}",
            details={"allowed": list(ALLOWED_AUDIO_TYPES)},
        )

    if not consent_acknowledged:
        raise BadRequestError("Recording consent must be acknowledged")

    file_bytes = await file.read()
    if not file_bytes:
        raise BadRequestError("Empty file")

    meta = {}
    if metadata:
        try:
            meta = json.loads(metadata)
        except json.JSONDecodeError:
            raise BadRequestError("Invalid metadata JSON")

    meeting = await meeting_service.create_meeting(
        organization_id=user.organization_id,
        user_id=user.id,
        title=title or file.filename or "Untitled Meeting",
        file_bytes=file_bytes,
        filename=file.filename or "recording",
        content_type=content_type,
        collection_id=collection_id,
        metadata=meta,
        consent_acknowledged=consent_acknowledged,
    )
    return DataResponse(data=MeetingResponse(**meeting))


@router.delete("/{meeting_id}", status_code=200)
async def delete_meeting(
    meeting_id: str,
    user: CurrentUser = Depends(require_role("admin")),
):
    await meeting_service.delete_meeting(meeting_id, user.organization_id, user.id)
    return {"data": None, "message": "Meeting deleted"}


@router.get("/{meeting_id}/transcript")
async def get_transcript(
    meeting_id: str,
    user: CurrentUser = Depends(get_current_user),
):
    meeting = await meeting_service.get_meeting(meeting_id, user.organization_id)
    return DataResponse(data={"transcript": meeting.get("transcript", "")})


@router.get("/{meeting_id}/summary", response_model=DataResponse[MeetingSummaryResponse])
async def get_summary(
    meeting_id: str,
    user: CurrentUser = Depends(get_current_user),
):
    summary = await meeting_service.get_summary(meeting_id, user.organization_id)
    return DataResponse(data=MeetingSummaryResponse(**summary))


@router.post("/{meeting_id}/reprocess")
async def reprocess_meeting(
    meeting_id: str,
    user: CurrentUser = Depends(require_role("admin")),
):
    from app.repositories.meeting_repo import meeting_repo
    from app.integrations.redis_client import TRANSCRIPTION_QUEUE, enqueue_job

    await meeting_repo.update_status(meeting_id, user.organization_id, "pending")
    await enqueue_job(
        TRANSCRIPTION_QUEUE,
        {"id": meeting_id, "organization_id": user.organization_id, "type": "transcription"},
    )
    return {"data": None, "message": "Meeting reprocessing queued"}


@router.get("/{meeting_id}/action-items", response_model=ListResponse[ActionItemResponse])
async def list_action_items(
    meeting_id: str,
    user: CurrentUser = Depends(get_current_user),
):
    items = await meeting_service.get_action_items(meeting_id, user.organization_id)
    return ListResponse(
        data=[ActionItemResponse(**i) for i in items],
        total=len(items),
        page=1,
        page_size=100,
    )


@router.patch("/{meeting_id}/action-items/{item_id}", response_model=DataResponse[ActionItemResponse])
async def update_action_item(
    meeting_id: str,
    item_id: str,
    body: ActionItemUpdateRequest,
    user: CurrentUser = Depends(get_current_user),
):
    item = await meeting_service.update_action_item(
        item_id, meeting_id, user.organization_id, body.model_dump(exclude_none=True)
    )
    return DataResponse(data=ActionItemResponse(**item))
