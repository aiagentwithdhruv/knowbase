"""Document chunk repository — includes vector search via pgvector RPC."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

import structlog

from app.integrations.supabase_client import get_supabase_service_client
from app.repositories.base_repo import BaseRepository

logger = structlog.get_logger(__name__)


class ChunkRepository(BaseRepository):
    table_name = "document_chunks"

    async def create_many(self, chunks: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Batch insert chunks."""
        if not chunks:
            return []
        client = await self._client()
        result = await client.table(self.table_name).insert(chunks).execute()
        return result.data or []

    async def list_by_document(
        self,
        document_id: str,
        organization_id: str,
        *,
        offset: int = 0,
        limit: int = 50,
    ) -> tuple[List[Dict[str, Any]], int]:
        return await self.list(
            organization_id,
            filters={"document_id": document_id},
            order_by="chunk_index",
            ascending=True,
            offset=offset,
            limit=limit,
        )

    async def delete_by_document(self, document_id: str, organization_id: str) -> int:
        """Delete all chunks for a document. Returns count deleted."""
        client = await self._client()
        result = (
            await client.table(self.table_name)
            .delete()
            .eq("document_id", document_id)
            .eq("organization_id", organization_id)
            .execute()
        )
        return len(result.data) if result.data else 0

    async def vector_search(
        self,
        query_embedding: List[float],
        organization_id: str,
        *,
        top_k: int = 10,
        collection_ids: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        """Perform vector similarity search using Supabase RPC.

        Expects a PostgreSQL function ``match_document_chunks`` to exist:
        ```sql
        CREATE OR REPLACE FUNCTION match_document_chunks(
            query_embedding vector(1536),
            match_count int DEFAULT 10,
            filter_org_id uuid DEFAULT NULL,
            filter_collection_ids uuid[] DEFAULT NULL
        )
        RETURNS TABLE (
            id uuid,
            document_id uuid,
            organization_id uuid,
            content text,
            chunk_index int,
            page int,
            section text,
            token_count int,
            metadata jsonb,
            similarity float
        )
        ```
        """
        client = await self._client()

        params: Dict[str, Any] = {
            "query_embedding": query_embedding,
            "match_count": top_k,
            "filter_org_id": organization_id,
        }
        if collection_ids:
            params["filter_collection_ids"] = collection_ids

        result = await client.rpc("match_document_chunks", params).execute()
        return result.data or []

    async def keyword_search(
        self,
        query: str,
        organization_id: str,
        *,
        top_k: int = 10,
        collection_ids: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        """Full-text / keyword search using Supabase RPC.

        Expects a PostgreSQL function ``keyword_search_chunks`` to exist:
        ```sql
        CREATE OR REPLACE FUNCTION keyword_search_chunks(
            search_query text,
            match_count int DEFAULT 10,
            filter_org_id uuid DEFAULT NULL,
            filter_collection_ids uuid[] DEFAULT NULL
        )
        RETURNS TABLE (
            id uuid,
            document_id uuid,
            organization_id uuid,
            content text,
            chunk_index int,
            page int,
            section text,
            token_count int,
            metadata jsonb,
            rank float
        )
        ```
        """
        client = await self._client()

        params: Dict[str, Any] = {
            "search_query": query,
            "match_count": top_k,
            "filter_org_id": organization_id,
        }
        if collection_ids:
            params["filter_collection_ids"] = collection_ids

        result = await client.rpc("keyword_search_chunks", params).execute()
        return result.data or []


chunk_repo = ChunkRepository()
