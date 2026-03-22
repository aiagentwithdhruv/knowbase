"""Worker entry point: polls Redis queues and dispatches jobs."""

from __future__ import annotations

import asyncio
import signal
import sys

import structlog

from app.integrations.redis_client import (
    INGESTION_QUEUE,
    SUMMARIZATION_QUEUE,
    TRANSCRIPTION_QUEUE,
    dequeue_job,
)
from app.workers.ingestion_worker import process_ingestion_job
from app.workers.summarization_worker import process_summarization_job
from app.workers.transcription_worker import process_transcription_job

logger = structlog.get_logger(__name__)

_shutdown = False


def _handle_signal(sig, frame):
    global _shutdown
    logger.info("shutdown_signal_received", signal=sig)
    _shutdown = True


async def poll_queues() -> None:
    """Main worker loop: poll all queues and dispatch jobs."""
    logger.info("worker_started", queues=[INGESTION_QUEUE, TRANSCRIPTION_QUEUE, SUMMARIZATION_QUEUE])

    while not _shutdown:
        # Poll ingestion queue
        job = await dequeue_job(INGESTION_QUEUE, timeout=2)
        if job:
            logger.info("job_received", queue=INGESTION_QUEUE, job_id=job.get("id"))
            try:
                await process_ingestion_job(job)
            except Exception as exc:
                logger.error("ingestion_job_failed", job_id=job.get("id"), error=str(exc))

        # Poll transcription queue
        job = await dequeue_job(TRANSCRIPTION_QUEUE, timeout=2)
        if job:
            logger.info("job_received", queue=TRANSCRIPTION_QUEUE, job_id=job.get("id"))
            try:
                await process_transcription_job(job)
            except Exception as exc:
                logger.error("transcription_job_failed", job_id=job.get("id"), error=str(exc))

        # Poll summarization queue
        job = await dequeue_job(SUMMARIZATION_QUEUE, timeout=2)
        if job:
            logger.info("job_received", queue=SUMMARIZATION_QUEUE, job_id=job.get("id"))
            try:
                await process_summarization_job(job)
            except Exception as exc:
                logger.error("summarization_job_failed", job_id=job.get("id"), error=str(exc))

        # Small sleep between poll cycles
        await asyncio.sleep(0.1)

    logger.info("worker_stopped")


def main():
    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)

    structlog.configure(
        processors=[
            structlog.contextvars.merge_contextvars,
            structlog.processors.add_log_level,
            structlog.processors.TimeStamper(fmt="iso"),
            structlog.dev.ConsoleRenderer(),
        ],
    )

    logger.info("starting_worker")
    asyncio.run(poll_queues())


if __name__ == "__main__":
    main()
