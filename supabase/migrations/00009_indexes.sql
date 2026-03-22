-- =============================================================================
-- Migration: 00009_indexes.sql
-- Purpose:   Performance indexes for all KnowBase tables
-- Idempotent: Yes (CREATE INDEX IF NOT EXISTS)
-- Depends on: 00003–00008 (all table migrations)
-- Notes:
--   - HNSW index on document_chunks.embedding is the most critical for RAG latency
--   - GIN index on content enables fast BM25-style full-text search
--   - GIN index on trgm enables fast LIKE/ILIKE for autocomplete
--   - Partial indexes used where soft-delete filtering is always applied
-- =============================================================================

-- ---------------------------------------------------------------------------
-- organizations
-- ---------------------------------------------------------------------------
-- Slug is unique by constraint but an explicit index speeds slug-based tenant lookups at API auth time
CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_slug
    ON organizations (slug);

-- ---------------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_users_organization_id
    ON users (organization_id);

-- Unique per-org email constraint is backed by a unique index
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_org_email
    ON users (organization_id, email);

CREATE INDEX IF NOT EXISTS idx_users_role
    ON users (role);

CREATE INDEX IF NOT EXISTS idx_users_department
    ON users (department)
    WHERE department IS NOT NULL;

-- ---------------------------------------------------------------------------
-- collections
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_collections_organization_id
    ON collections (organization_id)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_collections_access_level
    ON collections (organization_id, access_level)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_collections_department
    ON collections (organization_id, department)
    WHERE department IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_collections_created_at
    ON collections (organization_id, created_at DESC)
    WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- documents
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_documents_organization_id
    ON documents (organization_id)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_documents_collection_id
    ON documents (collection_id)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_documents_status
    ON documents (organization_id, status)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_documents_source_type
    ON documents (organization_id, source_type)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_documents_created_at
    ON documents (organization_id, created_at DESC)
    WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- document_chunks
-- The three indexes below are the core of RAG query performance.
-- ---------------------------------------------------------------------------

-- 1. Lookup chunks by parent document (used during re-ingestion delete + citation retrieval)
CREATE INDEX IF NOT EXISTS idx_document_chunks_document_id
    ON document_chunks (document_id);

-- 2. Tenant-scoped chunk access (used in RLS-aware queries)
CREATE INDEX IF NOT EXISTS idx_document_chunks_organization_id
    ON document_chunks (organization_id);

-- 3. Composite index for filtered vector search (org scoping before ANN)
CREATE INDEX IF NOT EXISTS idx_document_chunks_org_doc
    ON document_chunks (organization_id, document_id);

-- 4. HNSW vector index for approximate nearest-neighbor cosine similarity search
--    ef_construction=128 and m=16 are standard starting values; tune based on recall benchmarks.
--    This index is the primary enabler of sub-100ms RAG retrieval.
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding_hnsw
    ON document_chunks
    USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 128);

-- 5. GIN index on tsvector for BM25-style full-text search (hybrid search second leg)
--    english stemming applied; consider 'simple' config for multilingual orgs
CREATE INDEX IF NOT EXISTS idx_document_chunks_content_fts
    ON document_chunks
    USING gin (to_tsvector('english', content));

-- 6. GIN trigram index for fast ILIKE / autocomplete on content
CREATE INDEX IF NOT EXISTS idx_document_chunks_content_trgm
    ON document_chunks
    USING gin (content gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- collection_permissions
-- ---------------------------------------------------------------------------
-- Unique constraint already creates a btree index on (collection_id, user_id)
CREATE INDEX IF NOT EXISTS idx_collection_permissions_organization_id
    ON collection_permissions (organization_id);

-- Fast lookup of all permissions for a user (used in access-control middleware)
CREATE INDEX IF NOT EXISTS idx_collection_permissions_user_id
    ON collection_permissions (user_id);

-- ---------------------------------------------------------------------------
-- conversations
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_conversations_organization_id
    ON conversations (organization_id)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_conversations_user_id
    ON conversations (user_id)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_conversations_status
    ON conversations (organization_id, status)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_conversations_created_at
    ON conversations (organization_id, created_at DESC)
    WHERE deleted_at IS NULL;

-- Recency sort for conversation list (most recently active first)
CREATE INDEX IF NOT EXISTS idx_conversations_last_message_at
    ON conversations (organization_id, last_message_at DESC NULLS LAST)
    WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- messages
-- ---------------------------------------------------------------------------
-- Most reads are ordered message history for a specific conversation
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id
    ON messages (conversation_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_messages_organization_id
    ON messages (organization_id);

CREATE INDEX IF NOT EXISTS idx_messages_created_at
    ON messages (organization_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- meetings
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_meetings_organization_id
    ON meetings (organization_id)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_meetings_status
    ON meetings (organization_id, status)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_meetings_collection_id
    ON meetings (collection_id)
    WHERE collection_id IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_meetings_created_at
    ON meetings (organization_id, created_at DESC)
    WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- action_items
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_action_items_meeting_id
    ON action_items (meeting_id);

CREATE INDEX IF NOT EXISTS idx_action_items_organization_id
    ON action_items (organization_id);

CREATE INDEX IF NOT EXISTS idx_action_items_status
    ON action_items (organization_id, status);

-- Lookup action items assigned to a specific user
CREATE INDEX IF NOT EXISTS idx_action_items_assignee_user_id
    ON action_items (assignee_user_id)
    WHERE assignee_user_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- audit_logs
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_audit_logs_organization_id
    ON audit_logs (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id
    ON audit_logs (actor_id)
    WHERE actor_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_action
    ON audit_logs (organization_id, action);

CREATE INDEX IF NOT EXISTS idx_audit_logs_resource_type
    ON audit_logs (organization_id, resource_type)
    WHERE resource_type IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
    ON audit_logs (created_at DESC);

-- ---------------------------------------------------------------------------
-- ai_decision_logs
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_ai_decision_logs_organization_id
    ON ai_decision_logs (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_decision_logs_decision_type
    ON ai_decision_logs (organization_id, decision_type);

CREATE INDEX IF NOT EXISTS idx_ai_decision_logs_conversation_id
    ON ai_decision_logs (conversation_id)
    WHERE conversation_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ai_decision_logs_created_at
    ON ai_decision_logs (created_at DESC);

-- ---------------------------------------------------------------------------
-- ai_feedback
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_ai_feedback_organization_id
    ON ai_feedback (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_feedback_feedback_type
    ON ai_feedback (organization_id, feedback_type);

CREATE INDEX IF NOT EXISTS idx_ai_feedback_conversation_id
    ON ai_feedback (conversation_id);

CREATE INDEX IF NOT EXISTS idx_ai_feedback_created_at
    ON ai_feedback (created_at DESC);

-- ---------------------------------------------------------------------------
-- api_keys
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_api_keys_organization_id
    ON api_keys (organization_id);

-- Primary lookup path on every authenticated API request
CREATE UNIQUE INDEX IF NOT EXISTS idx_api_keys_key_hash
    ON api_keys (key_hash);

-- ---------------------------------------------------------------------------
-- ingestion_jobs
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_organization_id
    ON ingestion_jobs (organization_id);

-- Worker queue poll: find queued jobs ordered by creation time
CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_status
    ON ingestion_jobs (status, created_at ASC)
    WHERE status IN ('queued', 'processing');

CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_resource_type
    ON ingestion_jobs (organization_id, resource_type);

CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_created_at
    ON ingestion_jobs (created_at DESC);
