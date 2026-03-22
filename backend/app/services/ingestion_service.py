"""Ingestion service: parse, chunk, embed, store documents."""

from __future__ import annotations

import io
import math
from typing import Any, Dict, List, Optional

import structlog
import tiktoken

from app.core.config import get_settings
from app.core.exceptions import IngestionError
from app.integrations.openai_client import embed_texts
from app.integrations.redis_client import INGESTION_QUEUE, enqueue_job
from app.integrations.s3_client import download_file
from app.repositories.chunk_repo import chunk_repo
from app.repositories.collection_repo import collection_repo
from app.repositories.document_repo import document_repo
from app.services import audit_service

logger = structlog.get_logger(__name__)


# ── Document parsing ─────────────────────────────────────────────────────

async def parse_document(file_bytes: bytes, mime_type: str, filename: str) -> str:
    """Parse a document into raw text based on MIME type."""
    if mime_type == "application/pdf" or filename.lower().endswith(".pdf"):
        return _parse_pdf(file_bytes)
    elif mime_type in (
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/msword",
    ) or filename.lower().endswith(".docx"):
        return _parse_docx(file_bytes)
    elif mime_type.startswith("text/") or filename.lower().endswith(".txt"):
        return file_bytes.decode("utf-8", errors="replace")
    else:
        raise IngestionError(f"Unsupported file type: {mime_type}")


def _parse_pdf(file_bytes: bytes) -> str:
    """Extract text from PDF bytes using PyPDF2."""
    from PyPDF2 import PdfReader

    reader = PdfReader(io.BytesIO(file_bytes))
    pages: List[str] = []
    for page in reader.pages:
        text = page.extract_text()
        if text:
            pages.append(text.strip())
    if not pages:
        raise IngestionError("PDF contains no extractable text")
    return "\n\n".join(pages)


def _parse_docx(file_bytes: bytes) -> str:
    """Extract text from DOCX bytes using python-docx."""
    from docx import Document

    doc = Document(io.BytesIO(file_bytes))
    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
    if not paragraphs:
        raise IngestionError("DOCX contains no extractable text")
    return "\n\n".join(paragraphs)


# ── Text chunking ────────────────────────────────────────────────────────

def chunk_text(
    text: str,
    chunk_size: int = 1024,
    chunk_overlap: int = 200,
) -> List[Dict[str, Any]]:
    """Split text into overlapping chunks using a recursive approach.

    Splits on paragraph boundaries first, then sentences, then by token count.
    Each chunk includes metadata: chunk_index, token_count.
    """
    enc = tiktoken.encoding_for_model("gpt-4o")

    # Split into paragraphs
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]

    chunks: List[Dict[str, Any]] = []
    current_text = ""
    current_tokens = 0

    for para in paragraphs:
        para_tokens = len(enc.encode(para))

        if current_tokens + para_tokens <= chunk_size:
            current_text += ("\n\n" if current_text else "") + para
            current_tokens += para_tokens
        else:
            if current_text:
                chunks.append({
                    "content": current_text,
                    "token_count": current_tokens,
                    "chunk_index": len(chunks),
                })

            # Handle paragraphs longer than chunk_size
            if para_tokens > chunk_size:
                sentences = _split_sentences(para)
                sub_text = ""
                sub_tokens = 0
                for sent in sentences:
                    sent_tokens = len(enc.encode(sent))
                    if sub_tokens + sent_tokens <= chunk_size:
                        sub_text += (" " if sub_text else "") + sent
                        sub_tokens += sent_tokens
                    else:
                        if sub_text:
                            chunks.append({
                                "content": sub_text,
                                "token_count": sub_tokens,
                                "chunk_index": len(chunks),
                            })
                        sub_text = sent
                        sub_tokens = sent_tokens
                current_text = sub_text
                current_tokens = sub_tokens
            else:
                # Start new chunk with overlap from previous
                overlap_text = _get_overlap(current_text, chunk_overlap, enc)
                current_text = overlap_text + ("\n\n" if overlap_text else "") + para
                current_tokens = len(enc.encode(current_text))

    # Final chunk
    if current_text.strip():
        chunks.append({
            "content": current_text,
            "token_count": current_tokens if current_tokens > 0 else len(enc.encode(current_text)),
            "chunk_index": len(chunks),
        })

    logger.info("text_chunked", total_chunks=len(chunks), total_tokens=sum(c["token_count"] for c in chunks))
    return chunks


def _split_sentences(text: str) -> List[str]:
    """Simple sentence splitter."""
    import re

    sentences = re.split(r"(?<=[.!?])\s+", text)
    return [s.strip() for s in sentences if s.strip()]


def _get_overlap(text: str, overlap_tokens: int, enc) -> str:
    """Get the last N tokens of text as overlap for the next chunk."""
    if not text or overlap_tokens <= 0:
        return ""
    tokens = enc.encode(text)
    if len(tokens) <= overlap_tokens:
        return text
    overlap_token_ids = tokens[-overlap_tokens:]
    return enc.decode(overlap_token_ids)


# ── Embedding ────────────────────────────────────────────────────────────

async def embed_chunks(chunks: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Batch-embed chunk contents and attach embeddings."""
    texts = [c["content"] for c in chunks]
    embeddings = await embed_texts(texts)

    for chunk, embedding in zip(chunks, embeddings):
        chunk["embedding"] = embedding

    logger.info("chunks_embedded", count=len(chunks))
    return chunks


# ── Full ingestion pipeline ──────────────────────────────────────────────

async def process_document(
    document_id: str,
    organization_id: str,
) -> None:
    """Full ingestion pipeline: download -> parse -> chunk -> embed -> store.

    Called by the ingestion worker.
    """
    settings = get_settings()

    # 1. Get document record
    doc = await document_repo.get_by_id(document_id, organization_id)
    if not doc:
        logger.error("document_not_found", document_id=document_id)
        return

    await document_repo.update_status(document_id, organization_id, "processing")

    try:
        # 2. Download from S3
        s3_key = doc.get("source_ref", "")
        if not s3_key:
            raise IngestionError("Document has no S3 reference")

        file_bytes = await download_file(s3_key)

        # 3. Parse
        text = await parse_document(
            file_bytes,
            doc.get("mime_type", ""),
            doc.get("title", "document"),
        )

        # 4. Chunk
        chunks = chunk_text(
            text,
            chunk_size=settings.CHUNK_SIZE,
            chunk_overlap=settings.CHUNK_OVERLAP,
        )

        # 5. Embed
        chunks = await embed_chunks(chunks)

        # 6. Delete existing chunks (for reprocessing)
        await chunk_repo.delete_by_document(document_id, organization_id)

        # 7. Store chunks in DB
        chunk_records = []
        for chunk in chunks:
            chunk_records.append({
                "organization_id": organization_id,
                "document_id": document_id,
                "content": chunk["content"],
                "embedding": chunk["embedding"],
                "chunk_index": chunk["chunk_index"],
                "page": chunk.get("page"),
                "section": chunk.get("section"),
                "token_count": chunk["token_count"],
                "metadata": chunk.get("metadata", {}),
            })

        await chunk_repo.create_many(chunk_records)

        # 8. Update document status
        await document_repo.update_status(
            document_id, organization_id, "ready", chunk_count=len(chunks)
        )

        # 9. Update collection document count
        if doc.get("collection_id"):
            await collection_repo.increment_document_count(
                doc["collection_id"], organization_id, 1
            )

        logger.info(
            "document_ingested",
            document_id=document_id,
            chunks=len(chunks),
        )

    except Exception as exc:
        error_msg = str(exc)[:500]
        await document_repo.update_status(
            document_id, organization_id, "failed", error_message=error_msg
        )
        logger.error("ingestion_failed", document_id=document_id, error=error_msg)
        raise


async def queue_ingestion(
    document_id: str,
    organization_id: str,
) -> None:
    """Queue a document for async ingestion via Redis."""
    await enqueue_job(
        INGESTION_QUEUE,
        {
            "id": document_id,
            "organization_id": organization_id,
            "type": "document",
        },
    )
    logger.info("ingestion_queued", document_id=document_id)
