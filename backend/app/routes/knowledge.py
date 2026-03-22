"""Knowledge routes: documents CRUD + upload, collections CRUD."""

from __future__ import annotations

import json
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile

from app.core.exceptions import BadRequestError
from app.core.security import CurrentUser, get_current_user, require_role
from app.integrations.s3_client import upload_file
from app.repositories.document_repo import document_repo
from app.repositories.chunk_repo import chunk_repo
from app.schemas.collections import (
    CollectionCreateRequest,
    CollectionResponse,
    CollectionUpdateRequest,
)
from app.schemas.common import DataResponse, ListResponse
from app.schemas.documents import ChunkResponse, DocumentResponse, IngestUrlRequest
from app.services import audit_service, collection_service
from app.services.ingestion_service import queue_ingestion

router = APIRouter(prefix="/knowledge", tags=["Knowledge"])

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
    "text/plain",
    "text/markdown",
    "text/csv",
}


# ── Documents ────────────────────────────────────────────────────────────

@router.get("/documents", response_model=ListResponse[DocumentResponse])
async def list_documents(
    collection_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    source_type: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    user: CurrentUser = Depends(get_current_user),
):
    filters = {}
    if collection_id:
        filters["collection_id"] = collection_id
    if status:
        filters["status"] = status
    if source_type:
        filters["source_type"] = source_type

    offset = (page - 1) * page_size
    docs, total = await document_repo.list(
        user.organization_id,
        filters=filters,
        offset=offset,
        limit=page_size,
    )
    return ListResponse(
        data=[DocumentResponse(**d) for d in docs],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/documents/{document_id}", response_model=DataResponse[DocumentResponse])
async def get_document(
    document_id: str,
    user: CurrentUser = Depends(get_current_user),
):
    from app.core.exceptions import NotFoundError

    doc = await document_repo.get_by_id(document_id, user.organization_id)
    if not doc:
        raise NotFoundError("Document", document_id)
    return DataResponse(data=DocumentResponse(**doc))


@router.post("/documents", response_model=DataResponse[DocumentResponse], status_code=201)
async def upload_document(
    file: UploadFile = File(...),
    collection_id: str = Form(...),
    title: Optional[str] = Form(None),
    metadata: Optional[str] = Form(None),
    user: CurrentUser = Depends(require_role("admin", "department_head")),
):
    # Validate file type
    content_type = file.content_type or "application/octet-stream"
    if content_type not in ALLOWED_MIME_TYPES:
        raise BadRequestError(
            f"Unsupported file type: {content_type}",
            details={"allowed": list(ALLOWED_MIME_TYPES)},
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise BadRequestError("Empty file")

    # Parse metadata JSON
    meta = {}
    if metadata:
        try:
            meta = json.loads(metadata)
        except json.JSONDecodeError:
            raise BadRequestError("Invalid metadata JSON")

    # Upload to S3
    s3_key = await upload_file(
        file_bytes,
        user.organization_id,
        file.filename or "document",
        content_type=content_type,
        folder="documents",
    )

    # Create document record
    doc = await document_repo.create({
        "organization_id": user.organization_id,
        "collection_id": collection_id,
        "title": title or file.filename or "Untitled Document",
        "source_type": "upload",
        "source_ref": s3_key,
        "mime_type": content_type,
        "file_size_bytes": len(file_bytes),
        "status": "pending",
        "metadata": meta,
        "uploaded_by": user.id,
    })

    # Queue async ingestion
    await queue_ingestion(doc["id"], user.organization_id)

    await audit_service.log_action(
        user.organization_id,
        user.id,
        "document.upload",
        resource_type="document",
        resource_id=doc["id"],
        details={"title": doc["title"], "size": len(file_bytes)},
    )

    return DataResponse(data=DocumentResponse(**doc))


@router.delete("/documents/{document_id}", status_code=200)
async def delete_document(
    document_id: str,
    user: CurrentUser = Depends(require_role("admin")),
):
    from app.core.exceptions import NotFoundError

    success = await document_repo.soft_delete(document_id, user.organization_id)
    if not success:
        raise NotFoundError("Document", document_id)

    await audit_service.log_action(
        user.organization_id,
        user.id,
        "document.delete",
        resource_type="document",
        resource_id=document_id,
    )

    return {"data": None, "message": "Document deleted"}


@router.post("/documents/{document_id}/reprocess", response_model=DataResponse[DocumentResponse])
async def reprocess_document(
    document_id: str,
    user: CurrentUser = Depends(require_role("admin")),
):
    from app.core.exceptions import NotFoundError

    doc = await document_repo.get_by_id(document_id, user.organization_id)
    if not doc:
        raise NotFoundError("Document", document_id)

    await document_repo.update_status(document_id, user.organization_id, "pending")
    await queue_ingestion(document_id, user.organization_id)

    updated = await document_repo.get_by_id(document_id, user.organization_id)
    return DataResponse(data=DocumentResponse(**updated))


@router.get("/documents/{document_id}/chunks", response_model=ListResponse[ChunkResponse])
async def list_chunks(
    document_id: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    user: CurrentUser = Depends(get_current_user),
):
    offset = (page - 1) * page_size
    chunks, total = await chunk_repo.list_by_document(
        document_id, user.organization_id, offset=offset, limit=page_size
    )
    return ListResponse(
        data=[ChunkResponse(**c) for c in chunks],
        total=total,
        page=page,
        page_size=page_size,
    )


# ── Collections ──────────────────────────────────────────────────────────

@router.get("/collections", response_model=ListResponse[CollectionResponse])
async def list_collections(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    user: CurrentUser = Depends(get_current_user),
):
    collections, total = await collection_service.list_collections(
        user.organization_id,
        user.role,
        page=page,
        page_size=page_size,
    )
    return ListResponse(
        data=[CollectionResponse(**c) for c in collections],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/collections/{collection_id}", response_model=DataResponse[CollectionResponse])
async def get_collection(
    collection_id: str,
    user: CurrentUser = Depends(get_current_user),
):
    collection = await collection_service.get_collection(collection_id, user.organization_id)
    return DataResponse(data=CollectionResponse(**collection))


@router.post("/collections", response_model=DataResponse[CollectionResponse], status_code=201)
async def create_collection(
    body: CollectionCreateRequest,
    user: CurrentUser = Depends(require_role("admin", "department_head")),
):
    collection = await collection_service.create_collection(
        user.organization_id,
        user.id,
        name=body.name,
        description=body.description,
        access_level=body.access_level.value,
        department=body.department,
        metadata=body.metadata,
    )
    return DataResponse(data=CollectionResponse(**collection))


@router.patch("/collections/{collection_id}", response_model=DataResponse[CollectionResponse])
async def update_collection(
    collection_id: str,
    body: CollectionUpdateRequest,
    user: CurrentUser = Depends(require_role("admin", "department_head")),
):
    updates = body.model_dump(exclude_none=True)
    if "access_level" in updates:
        updates["access_level"] = updates["access_level"].value
    collection = await collection_service.update_collection(
        collection_id, user.organization_id, user.id, updates
    )
    return DataResponse(data=CollectionResponse(**collection))


@router.delete("/collections/{collection_id}", status_code=200)
async def delete_collection(
    collection_id: str,
    user: CurrentUser = Depends(require_role("admin")),
):
    await collection_service.delete_collection(collection_id, user.organization_id, user.id)
    return {"data": None, "message": "Collection deleted"}


@router.get("/collections/{collection_id}/documents", response_model=ListResponse[DocumentResponse])
async def list_collection_documents(
    collection_id: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    user: CurrentUser = Depends(get_current_user),
):
    offset = (page - 1) * page_size
    docs, total = await document_repo.list_by_collection(
        collection_id, user.organization_id, offset=offset, limit=page_size
    )
    return ListResponse(
        data=[DocumentResponse(**d) for d in docs],
        total=total,
        page=page,
        page_size=page_size,
    )
