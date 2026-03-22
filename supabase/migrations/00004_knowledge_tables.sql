-- =============================================================================
-- Migration: 00004_knowledge_tables.sql
-- Purpose:   Document storage and RAG chunk tables for KnowBase
-- Tables:    documents, document_chunks, collection_permissions
-- Idempotent: Yes (CREATE TABLE IF NOT EXISTS)
-- Depends on: 00003_core_tables.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- documents
-- Source documents ingested into the RAG pipeline.
-- Soft-deleted so chunks and audit references remain valid.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS documents (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    collection_id   uuid        NOT NULL REFERENCES collections (id) ON DELETE CASCADE,
    title           text        NOT NULL,
    source_type     source_type_enum NOT NULL,
    -- For uploads: S3 key (e.g., "org-id/docs/file.pdf"). For urls: the scraped URL.
    source_ref      text,
    -- MIME type of original file (e.g., "application/pdf", "text/plain")
    mime_type       text,
    file_size_bytes bigint,
    status          document_status_enum NOT NULL DEFAULT 'pending',
    -- Populated when status = 'failed'; surfaced to admin for debugging
    error_message   text,
    -- Denormalized chunk count; maintained by trigger after ingestion completes
    chunk_count     int         NOT NULL DEFAULT 0,
    -- Incremented when document is re-ingested with new content
    version         int         NOT NULL DEFAULT 1,
    -- Arbitrary metadata: {"author": "...", "department": "...", "tags": [...]}
    metadata        jsonb       NOT NULL DEFAULT '{}',
    uploaded_by     uuid        REFERENCES users (id) ON DELETE SET NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    deleted_at      timestamptz
);

COMMENT ON TABLE documents IS 'Source documents for RAG. One document = one ingestion job = N chunks in document_chunks.';
COMMENT ON COLUMN documents.source_ref IS 'S3 object key for uploads; source URL for url-type; external ID for api-type.';
COMMENT ON COLUMN documents.chunk_count IS 'Denormalized; reflects count of document_chunks rows for this document.';
COMMENT ON COLUMN documents.version IS 'Incremented on re-ingestion. Old chunks are deleted before new ones are written.';
COMMENT ON COLUMN documents.deleted_at IS 'Soft delete. Chunks are hard-deleted on document soft-delete via background job.';

-- ---------------------------------------------------------------------------
-- document_chunks
-- Chunked text segments with pgvector embeddings for similarity search.
-- High write volume during ingestion; high read volume during RAG retrieval.
-- No updated_at: chunks are immutable — delete and re-create on re-ingestion.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS document_chunks (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    document_id     uuid        NOT NULL REFERENCES documents (id) ON DELETE CASCADE,
    -- Raw text content of this chunk; used in BM25 and returned to LLM as context
    content         text        NOT NULL,
    -- 1536-dimensional vector from OpenAI text-embedding-3-small
    embedding       vector(1536) NOT NULL,
    -- 0-based position of this chunk within the parent document
    chunk_index     int         NOT NULL,
    -- Source page number in the original file (nullable for non-paged content)
    page            int,
    -- Section heading at the point of chunking (e.g., "3. Architecture")
    section         text,
    -- Token count used during chunking; useful for cost estimation
    token_count     int,
    -- Extra metadata: {"heading_level": 2, "language": "en"}
    metadata        jsonb       NOT NULL DEFAULT '{}',
    created_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE document_chunks IS 'Immutable chunked text + embeddings. Deleted and recreated on document re-ingestion.';
COMMENT ON COLUMN document_chunks.embedding IS 'OpenAI text-embedding-3-small output (1536 dims). Used with HNSW index for cosine similarity search.';
COMMENT ON COLUMN document_chunks.chunk_index IS '0-based ordering within document. Used to reconstruct reading order for citations.';
COMMENT ON COLUMN document_chunks.section IS 'Section heading detected at chunk time. Surfaced in citation cards in the UI.';

-- ---------------------------------------------------------------------------
-- collection_permissions
-- Explicit user-level grants for restricted collections.
-- Only consulted when collection.access_level = 'restricted'.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS collection_permissions (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    collection_id   uuid        NOT NULL REFERENCES collections (id) ON DELETE CASCADE,
    user_id         uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    permission      permission_enum NOT NULL,
    -- The admin who granted this permission; nullable if granted by system
    granted_by      uuid        REFERENCES users (id) ON DELETE SET NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),

    -- Each user has exactly one explicit permission row per collection
    CONSTRAINT collection_permissions_unique UNIQUE (collection_id, user_id)
);

COMMENT ON TABLE collection_permissions IS 'Explicit per-user access grants for restricted collections. Ignored when collection.access_level != restricted.';
COMMENT ON COLUMN collection_permissions.permission IS 'read=search/view, write=upload/edit/delete documents, admin=manage collection settings and permissions.';
