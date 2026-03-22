"""Document repository."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.repositories.base_repo import BaseRepository


class DocumentRepository(BaseRepository):
    table_name = "documents"

    async def list_by_collection(
        self,
        collection_id: str,
        organization_id: str,
        *,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[List[Dict[str, Any]], int]:
        return await self.list(
            organization_id,
            filters={"collection_id": collection_id},
            offset=offset,
            limit=limit,
        )

    async def update_status(
        self,
        document_id: str,
        organization_id: str,
        status: str,
        *,
        error_message: Optional[str] = None,
        chunk_count: Optional[int] = None,
    ) -> Optional[Dict[str, Any]]:
        data: Dict[str, Any] = {"status": status}
        if error_message is not None:
            data["error_message"] = error_message
        if chunk_count is not None:
            data["chunk_count"] = chunk_count
        return await self.update(document_id, organization_id, data)

    async def increment_chunk_count(
        self, document_id: str, organization_id: str, count: int
    ) -> None:
        """Set the chunk_count field to the given count."""
        await self.update(document_id, organization_id, {"chunk_count": count})


document_repo = DocumentRepository()
