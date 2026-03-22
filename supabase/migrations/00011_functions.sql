-- =============================================================================
-- Migration: 00011_functions.sql
-- Purpose:   Helper functions and triggers for KnowBase
-- Idempotent: Yes (CREATE OR REPLACE FUNCTION)
-- Depends on: 00003–00010
--
-- Functions:
--   match_documents()         — vector similarity search for RAG retrieval
--   update_document_count()   — trigger: maintain collections.document_count
--   update_message_count()    — trigger: maintain conversations.message_count + last_message_at
--   set_updated_at()          — trigger: auto-update updated_at on row change
-- =============================================================================

-- ---------------------------------------------------------------------------
-- set_updated_at()
-- Generic trigger function that sets updated_at = now() before any UPDATE.
-- Attach to every table that has an updated_at column.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

-- Attach set_updated_at trigger to all tables with updated_at
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN
        SELECT unnest(ARRAY[
            'organizations',
            'users',
            'collections',
            'documents',
            'conversations',
            'meetings',
            'action_items'
        ])
    LOOP
        -- Drop trigger if it already exists (idempotency)
        EXECUTE format('DROP TRIGGER IF EXISTS trg_set_updated_at ON %I', t);
        EXECUTE format(
            'CREATE TRIGGER trg_set_updated_at
             BEFORE UPDATE ON %I
             FOR EACH ROW EXECUTE FUNCTION set_updated_at()',
            t
        );
    END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- update_document_count()
-- Trigger on documents: increments or decrements collections.document_count
-- when a document is inserted, soft-deleted, or hard-deleted.
--
-- Soft-delete: deleted_at transitions from NULL → timestamp = decrement
-- Soft-undelete: deleted_at transitions from timestamp → NULL = increment
-- Hard delete: always decrements
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION update_document_count()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        -- Only count the document if it's not being inserted already soft-deleted
        IF NEW.deleted_at IS NULL THEN
            UPDATE collections
            SET document_count = document_count + 1
            WHERE id = NEW.collection_id;
        END IF;

    ELSIF TG_OP = 'UPDATE' THEN
        -- Soft delete: was active, now deleted
        IF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
            UPDATE collections
            SET document_count = GREATEST(document_count - 1, 0)
            WHERE id = NEW.collection_id;
        END IF;
        -- Soft undelete: was deleted, now active
        IF OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL THEN
            UPDATE collections
            SET document_count = document_count + 1
            WHERE id = NEW.collection_id;
        END IF;
        -- Collection moved: adjust both old and new collection counts
        IF OLD.collection_id IS DISTINCT FROM NEW.collection_id THEN
            -- Old document was active in old collection
            IF OLD.deleted_at IS NULL THEN
                UPDATE collections
                SET document_count = GREATEST(document_count - 1, 0)
                WHERE id = OLD.collection_id;
            END IF;
            -- New collection gets it only if document is active
            IF NEW.deleted_at IS NULL THEN
                UPDATE collections
                SET document_count = document_count + 1
                WHERE id = NEW.collection_id;
            END IF;
        END IF;

    ELSIF TG_OP = 'DELETE' THEN
        -- Hard delete: decrement if the document was active at time of deletion
        IF OLD.deleted_at IS NULL THEN
            UPDATE collections
            SET document_count = GREATEST(document_count - 1, 0)
            WHERE id = OLD.collection_id;
        END IF;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_update_document_count ON documents;
CREATE TRIGGER trg_update_document_count
    AFTER INSERT OR UPDATE OF deleted_at, collection_id OR DELETE
    ON documents
    FOR EACH ROW EXECUTE FUNCTION update_document_count();

-- ---------------------------------------------------------------------------
-- update_message_count()
-- Trigger on messages: increments conversations.message_count and updates
-- conversations.last_message_at whenever a new message is inserted.
-- No decrement path needed — messages are not soft-deleted individually;
-- they cascade-delete with the conversation.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION update_message_count()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE conversations
        SET
            message_count   = message_count + 1,
            last_message_at = NEW.created_at,
            updated_at      = now()
        WHERE id = NEW.conversation_id;

    ELSIF TG_OP = 'DELETE' THEN
        -- Recalculate after hard delete (rare; happens only on conversation cascade)
        UPDATE conversations
        SET
            message_count   = GREATEST(message_count - 1, 0),
            last_message_at = (
                SELECT MAX(created_at)
                FROM messages
                WHERE conversation_id = OLD.conversation_id
            ),
            updated_at = now()
        WHERE id = OLD.conversation_id;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_update_message_count ON messages;
CREATE TRIGGER trg_update_message_count
    AFTER INSERT OR DELETE
    ON messages
    FOR EACH ROW EXECUTE FUNCTION update_message_count();

-- ---------------------------------------------------------------------------
-- match_documents(query_embedding, match_organization_id, match_count, match_threshold)
-- Core RAG retrieval function: returns the top N most similar document chunks
-- for a given query embedding, scoped to the organization, ordered by cosine
-- similarity descending, filtered by a minimum similarity threshold.
--
-- Called by rag_service.py for every user chat message.
--
-- Returns:
--   chunk_id        — document_chunks.id
--   document_id     — parent document UUID
--   content         — chunk text (passed as context to LLM)
--   similarity      — cosine similarity score (0.0-1.0, higher = more relevant)
--   chunk_index     — position within document (for citation ordering)
--   page            — source page number
--   section         — section heading at chunk point
--   metadata        — chunk metadata JSONB
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION match_documents(
    query_embedding     vector(1536),
    match_organization_id uuid,
    match_count         int     DEFAULT 10,
    match_threshold     float   DEFAULT 0.70
)
RETURNS TABLE (
    chunk_id        uuid,
    document_id     uuid,
    content         text,
    similarity      float,
    chunk_index     int,
    page            int,
    section         text,
    metadata        jsonb
)
LANGUAGE plpgsql STABLE PARALLEL SAFE
AS $$
BEGIN
    RETURN QUERY
    SELECT
        dc.id               AS chunk_id,
        dc.document_id      AS document_id,
        dc.content          AS content,
        -- cosine similarity: 1 - cosine distance. Range: [0, 1]; 1 = identical.
        (1 - (dc.embedding <=> query_embedding))::float AS similarity,
        dc.chunk_index      AS chunk_index,
        dc.page             AS page,
        dc.section          AS section,
        dc.metadata         AS metadata
    FROM document_chunks dc
    -- Only return chunks from active (non-deleted) documents in the target org
    INNER JOIN documents d ON d.id = dc.document_id
        AND d.deleted_at IS NULL
        AND d.status = 'ready'
    WHERE
        dc.organization_id = match_organization_id
        AND (1 - (dc.embedding <=> query_embedding)) >= match_threshold
    ORDER BY dc.embedding <=> query_embedding ASC  -- ascending = most similar first
    LIMIT match_count;
END;
$$;

COMMENT ON FUNCTION match_documents IS
    'RAG retrieval: returns top-N document_chunks ordered by cosine similarity for a query embedding. '
    'Filters to ready documents in the organization. Used by rag_service.py before LLM call.';
