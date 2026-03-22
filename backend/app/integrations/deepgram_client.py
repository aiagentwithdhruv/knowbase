"""Async Deepgram client for speech-to-text transcription."""

from __future__ import annotations

from typing import Optional

from deepgram import DeepgramClient, PrerecordedOptions
import structlog

from app.core.config import Settings, get_settings
from app.core.exceptions import ExternalServiceError

logger = structlog.get_logger(__name__)

_client: Optional[DeepgramClient] = None


def get_deepgram_client(settings: Settings | None = None) -> DeepgramClient:
    """Return or create the Deepgram client."""
    global _client
    if _client is None:
        _settings = settings or get_settings()
        _client = DeepgramClient(_settings.DEEPGRAM_API_KEY)
        logger.info("deepgram_client_initialized")
    return _client


def close_deepgram_client() -> None:
    global _client
    _client = None
    logger.info("deepgram_client_closed")


async def transcribe_audio_url(audio_url: str) -> dict:
    """Transcribe audio from a URL using Deepgram batch API.

    Returns dict with 'transcript', 'duration_seconds', 'confidence'.
    """
    client = get_deepgram_client()

    options = PrerecordedOptions(
        model="nova-2",
        smart_format=True,
        punctuate=True,
        paragraphs=True,
        utterances=True,
        language="en",
    )

    try:
        response = await client.listen.asyncrest.v("1").transcribe_url(
            {"url": audio_url},
            options,
        )

        result = response.to_dict()
        channels = result.get("results", {}).get("channels", [])

        if not channels:
            raise ExternalServiceError("Deepgram", "No transcription channels returned")

        alternatives = channels[0].get("alternatives", [])
        if not alternatives:
            raise ExternalServiceError("Deepgram", "No transcription alternatives returned")

        best = alternatives[0]
        transcript = best.get("transcript", "")
        confidence = best.get("confidence", 0.0)

        metadata = result.get("metadata", {})
        duration = metadata.get("duration", 0.0)

        logger.info(
            "deepgram_transcription_complete",
            duration_seconds=round(duration),
            confidence=round(confidence, 3),
            transcript_length=len(transcript),
        )

        return {
            "transcript": transcript,
            "duration_seconds": round(duration),
            "confidence": confidence,
        }

    except ExternalServiceError:
        raise
    except Exception as exc:
        logger.error("deepgram_transcription_error", error=str(exc))
        raise ExternalServiceError("Deepgram", str(exc))


async def transcribe_audio_bytes(audio_bytes: bytes, mime_type: str = "audio/mp3") -> dict:
    """Transcribe audio from raw bytes."""
    client = get_deepgram_client()

    options = PrerecordedOptions(
        model="nova-2",
        smart_format=True,
        punctuate=True,
        paragraphs=True,
        utterances=True,
        language="en",
    )

    try:
        source = {"buffer": audio_bytes, "mimetype": mime_type}
        response = await client.listen.asyncrest.v("1").transcribe_file(source, options)

        result = response.to_dict()
        channels = result.get("results", {}).get("channels", [])

        if not channels or not channels[0].get("alternatives"):
            raise ExternalServiceError("Deepgram", "Empty transcription result")

        best = channels[0]["alternatives"][0]

        return {
            "transcript": best.get("transcript", ""),
            "duration_seconds": round(result.get("metadata", {}).get("duration", 0.0)),
            "confidence": best.get("confidence", 0.0),
        }

    except ExternalServiceError:
        raise
    except Exception as exc:
        logger.error("deepgram_bytes_transcription_error", error=str(exc))
        raise ExternalServiceError("Deepgram", str(exc))
