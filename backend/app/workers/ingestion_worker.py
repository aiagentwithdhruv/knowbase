"""Ingestion worker: processes document ingestion jobs from Redis queue."""

from __future__ import annotations

from typing import Any, Dict

import structlog

from app.services.ingestion_service import process_document

logger = structlog.get_logger(__name__)


async def process_ingestion_job(job: Dict[str, Any]) -> None:
    """Process a single document ingestion job.

    Job format: {"id": "<document_id>", "organization_id": "<org_id>", "type": "document"}
    """
    document_id = job.get("id")
    organization_id = job.get("organization_id")

    if not document_id or not organization_id:
        logger.error("invalid_ingestion_job", job=job)
        return

    logger.info("ingestion_job_started", document_id=document_id)

    try:
        await process_document(document_id, organization_id)
        logger.info("ingestion_job_completed", document_id=document_id)
    except Exception as exc:
        logger.error(
            "ingestion_job_error",
            document_id=document_id,
            error=str(exc),
        )
        # Error already handled in process_document (status set to failed)
