"""AWS S3 client for document and recording storage."""

from __future__ import annotations

import uuid
from typing import Optional

import boto3
from botocore.config import Config as BotoConfig
import structlog

from app.core.config import Settings, get_settings
from app.core.exceptions import ExternalServiceError

logger = structlog.get_logger(__name__)

_s3_client = None


def get_s3_client(settings: Settings | None = None):
    """Return or create the boto3 S3 client."""
    global _s3_client
    if _s3_client is None:
        _settings = settings or get_settings()
        _s3_client = boto3.client(
            "s3",
            region_name=_settings.AWS_REGION,
            aws_access_key_id=_settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=_settings.AWS_SECRET_ACCESS_KEY,
            config=BotoConfig(signature_version="s3v4"),
        )
        logger.info("s3_client_initialized")
    return _s3_client


def close_s3_client() -> None:
    global _s3_client
    _s3_client = None


async def upload_file(
    file_bytes: bytes,
    organization_id: str,
    filename: str,
    content_type: str = "application/octet-stream",
    folder: str = "documents",
) -> str:
    """Upload file to S3. Returns the S3 key."""
    settings = get_settings()
    client = get_s3_client()

    file_id = str(uuid.uuid4())
    key = f"{folder}/{organization_id}/{file_id}/{filename}"

    try:
        client.put_object(
            Bucket=settings.AWS_S3_BUCKET,
            Key=key,
            Body=file_bytes,
            ContentType=content_type,
        )
        logger.info("s3_upload_complete", key=key, size=len(file_bytes))
        return key
    except Exception as exc:
        logger.error("s3_upload_error", error=str(exc))
        raise ExternalServiceError("S3", str(exc))


async def download_file(key: str) -> bytes:
    """Download a file from S3. Returns raw bytes."""
    settings = get_settings()
    client = get_s3_client()

    try:
        response = client.get_object(Bucket=settings.AWS_S3_BUCKET, Key=key)
        return response["Body"].read()
    except Exception as exc:
        logger.error("s3_download_error", key=key, error=str(exc))
        raise ExternalServiceError("S3", str(exc))


async def generate_presigned_url(key: str, expiry_seconds: int = 3600) -> str:
    """Generate a pre-signed URL for secure, time-limited access."""
    settings = get_settings()
    client = get_s3_client()

    try:
        url = client.generate_presigned_url(
            "get_object",
            Params={"Bucket": settings.AWS_S3_BUCKET, "Key": key},
            ExpiresIn=expiry_seconds,
        )
        return url
    except Exception as exc:
        logger.error("s3_presign_error", key=key, error=str(exc))
        raise ExternalServiceError("S3", str(exc))


async def delete_file(key: str) -> None:
    """Delete a file from S3."""
    settings = get_settings()
    client = get_s3_client()

    try:
        client.delete_object(Bucket=settings.AWS_S3_BUCKET, Key=key)
        logger.info("s3_delete_complete", key=key)
    except Exception as exc:
        logger.error("s3_delete_error", key=key, error=str(exc))
        raise ExternalServiceError("S3", str(exc))
