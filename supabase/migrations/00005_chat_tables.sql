-- =============================================================================
-- Migration: 00005_chat_tables.sql
-- Purpose:   Chat conversation and message tables for KnowBase
-- Tables:    conversations, messages
-- Idempotent: Yes (CREATE TABLE IF NOT EXISTS)
-- Depends on: 00003_core_tables.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- conversations
-- A conversation thread between one user and the AI.
-- Scoped per user and organization; users cannot see each other's conversations.
-- Soft-deleted so messages and audit references remain valid.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS conversations (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    user_id         uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    -- Auto-generated from the first user message; null until first message is saved
    title           text,
    status          conversation_status_enum NOT NULL DEFAULT 'active',
    -- Denormalized count maintained by trigger; avoids COUNT(*) on messages at query time
    message_count   int         NOT NULL DEFAULT 0,
    -- Denormalized timestamp of last message; used for recency-sorted conversation list
    last_message_at timestamptz,
    metadata        jsonb       NOT NULL DEFAULT '{}',
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    deleted_at      timestamptz
);

COMMENT ON TABLE conversations IS 'Chat threads between a user and the AI. Each conversation holds an ordered set of messages.';
COMMENT ON COLUMN conversations.title IS 'Auto-generated from the first user message via LLM title generation. Null until first message.';
COMMENT ON COLUMN conversations.message_count IS 'Denormalized; maintained by update_message_count() trigger. Do not update directly.';
COMMENT ON COLUMN conversations.last_message_at IS 'Denormalized; updated by trigger on message insert. Used to sort conversation list by recency.';

-- ---------------------------------------------------------------------------
-- messages
-- Individual turns in a conversation (user or AI).
-- Immutable after creation — no updated_at.
-- citations: array of objects [{chunk_id, document_title, page, section, score}]
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS messages (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    conversation_id uuid        NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    role            message_role_enum NOT NULL,
    -- Full message text (user question or AI answer)
    content         text        NOT NULL,
    -- Array of citation objects for assistant messages; null for user/system messages
    -- Schema: [{"chunk_id": uuid, "document_id": uuid, "title": str, "page": int, "section": str, "score": float}]
    citations       jsonb,
    -- Total tokens consumed (prompt + completion) for AI messages
    tokens_used     int,
    -- Model used to generate this response (e.g., "gpt-4o", "gpt-4o-mini")
    model           text,
    -- Wall-clock latency from request to first token (streaming) or full response
    latency_ms      int,
    -- Estimated USD cost for this message based on model pricing
    cost_usd        float,
    metadata        jsonb       NOT NULL DEFAULT '{}',
    created_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE messages IS 'Immutable message turns. Append-only: never update, only insert. Delete cascades from conversation.';
COMMENT ON COLUMN messages.citations IS 'JSON array of source chunk references surfaced in the UI. Only populated for role=assistant.';
COMMENT ON COLUMN messages.cost_usd IS 'Estimated cost at time of generation. Accumulated in analytics for cost tracking dashboard.';
