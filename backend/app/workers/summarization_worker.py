"""Summarization worker: processes meeting summarization jobs."""

from __future__ import annotations

from typing import Any, Dict

import structlog

from app.repositories.meeting_repo import meeting_repo
from app.services.ingestion_service import chunk_text, embed_chunks
from app.services.meeting_service import summarize_transcript
from app.repositories.chunk_repo import chunk_repo

logger = structlog.get_logger(__name__)


async def process_summarization_job(job: Dict[str, Any]) -> None:
    """Process a meeting summarization job.

    Job format: {"id": "<meeting_id>", "organization_id": "<org_id>", "type": "summarization"}
    """
    meeting_id = job.get("id")
    organization_id = job.get("organization_id")

    if not meeting_id or not organization_id:
        logger.error("invalid_summarization_job", job=job)
        return

    logger.info("summarization_job_started", meeting_id=meeting_id)

    try:
        # Get meeting
        meeting = await meeting_repo.get_by_id(meeting_id, organization_id)
        if not meeting:
            logger.error("meeting_not_found", meeting_id=meeting_id)
            return

        transcript = meeting.get("transcript", "")
        if not transcript:
            logger.error("no_transcript", meeting_id=meeting_id)
            await meeting_repo.update_status(
                meeting_id, organization_id, "failed",
                error_message="No transcript available for summarization",
            )
            return

        # Generate summary
        summary_result = await summarize_transcript(meeting_id, organization_id, transcript)

        # Chunk the transcript for RAG searchability
        combined_text = f"Meeting: {meeting.get('title', 'Untitled')}\n\n"
        combined_text += f"Summary: {summary_result.get('summary', '')}\n\n"
        combined_text += f"Transcript:\n{transcript}"

        chunks = chunk_text(combined_text, chunk_size=1024, chunk_overlap=200)
        chunks = await embed_chunks(chunks)

        # Store chunks in DB (linked to a pseudo-document for the meeting)
        chunk_records = []
        for chunk_data in chunks:
            chunk_records.append({
                "organization_id": organization_id,
                "document_id": meeting_id,  # Using meeting_id as document_id
                "content": chunk_data["content"],
                "embedding": chunk_data["embedding"],
                "chunk_index": chunk_data["chunk_index"],
                "token_count": chunk_data["token_count"],
                "metadata": {
                    "source_type": "meeting",
                    "meeting_id": meeting_id,
                    "title": meeting.get("title", ""),
                },
            })

        if chunk_records:
            await chunk_repo.create_many(chunk_records)

        logger.info(
            "summarization_job_completed",
            meeting_id=meeting_id,
            chunks=len(chunk_records),
        )

    except Exception as exc:
        error_msg = str(exc)[:500]
        logger.error("summarization_job_error", meeting_id=meeting_id, error=error_msg)
        # Status is already set to failed inside summarize_transcript on error
