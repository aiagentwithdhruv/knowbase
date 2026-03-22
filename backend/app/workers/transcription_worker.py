"""Transcription worker: processes meeting transcription jobs."""

from __future__ import annotations

from typing import Any, Dict

import structlog

from app.integrations.deepgram_client import transcribe_audio_url
from app.integrations.redis_client import SUMMARIZATION_QUEUE, enqueue_job
from app.integrations.s3_client import generate_presigned_url
from app.repositories.meeting_repo import meeting_repo
from app.services import audit_service

logger = structlog.get_logger(__name__)


async def process_transcription_job(job: Dict[str, Any]) -> None:
    """Process a meeting transcription job.

    Job format: {"id": "<meeting_id>", "organization_id": "<org_id>", "type": "transcription"}
    """
    meeting_id = job.get("id")
    organization_id = job.get("organization_id")

    if not meeting_id or not organization_id:
        logger.error("invalid_transcription_job", job=job)
        return

    logger.info("transcription_job_started", meeting_id=meeting_id)

    try:
        # Get meeting record
        meeting = await meeting_repo.get_by_id(meeting_id, organization_id)
        if not meeting:
            logger.error("meeting_not_found", meeting_id=meeting_id)
            return

        # Update status
        await meeting_repo.update_status(meeting_id, organization_id, "transcribing")

        # Get presigned URL for the recording
        recording_key = meeting.get("recording_url", "")
        if not recording_key:
            raise ValueError("Meeting has no recording URL")

        presigned_url = await generate_presigned_url(recording_key, expiry_seconds=3600)

        # Transcribe via Deepgram
        result = await transcribe_audio_url(presigned_url)

        transcript = result.get("transcript", "")
        duration = result.get("duration_seconds", 0)

        if not transcript:
            raise ValueError("Empty transcript returned from Deepgram")

        # Store transcript
        await meeting_repo.set_transcript(
            meeting_id, organization_id, transcript, duration
        )

        # Log cost (Deepgram Nova-2: $0.0043/min)
        cost_usd = (duration / 60.0) * 0.0043
        await audit_service.log_ai_decision(
            organization_id,
            decision_type="meeting_transcription",
            model="deepgram-nova-2",
            input_tokens=0,
            output_tokens=0,
            cost_usd=round(cost_usd, 6),
            latency_ms=0,
            meeting_id=meeting_id,
        )

        # Queue summarization
        await enqueue_job(
            SUMMARIZATION_QUEUE,
            {
                "id": meeting_id,
                "organization_id": organization_id,
                "type": "summarization",
            },
        )

        logger.info(
            "transcription_job_completed",
            meeting_id=meeting_id,
            duration_seconds=duration,
            transcript_length=len(transcript),
        )

    except Exception as exc:
        error_msg = str(exc)[:500]
        await meeting_repo.update_status(
            meeting_id, organization_id, "failed", error_message=error_msg
        )
        logger.error("transcription_job_error", meeting_id=meeting_id, error=error_msg)
