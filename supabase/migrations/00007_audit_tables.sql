-- =============================================================================
-- Migration: 00007_audit_tables.sql
-- Purpose:   Audit trail and AI observability tables for KnowBase
-- Tables:    audit_logs, ai_decision_logs, ai_feedback
-- Idempotent: Yes (CREATE TABLE IF NOT EXISTS)
-- Depends on: 00003_core_tables.sql, 00005_chat_tables.sql, 00006_meeting_tables.sql
-- Notes:     audit_logs is append-only; no updates or deletes in application code.
--            Partition by month recommended at enterprise scale (post-MVP).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- audit_logs
-- Immutable audit trail for every user action and system event.
-- Admin-only read access via RLS. Append-only — never update or delete rows.
-- Planned: partition by month and archive after 12 months at enterprise scale.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    -- Null for system-initiated actions (ingestion workers, scheduled jobs)
    actor_id        uuid        REFERENCES users (id) ON DELETE SET NULL,
    -- Dot-namespaced action identifier: "search.query", "document.upload", "meeting.create", "user.invite"
    action          text        NOT NULL,
    -- Resource category: "document", "collection", "meeting", "conversation", "user", "api_key"
    resource_type   text,
    -- UUID of the affected resource row
    resource_id     uuid,
    -- Action-specific payload; schema varies by action type
    details         jsonb       NOT NULL DEFAULT '{}',
    -- Client IP address for security forensics; nullable if not available (API keys, workers)
    ip              text,
    created_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE audit_logs IS 'Immutable append-only audit trail. Every user action and system event is recorded here. Admin-only read via RLS.';
COMMENT ON COLUMN audit_logs.action IS 'Dot-namespaced action: "search.query", "document.upload", "collection.create", "meeting.transcribe", "user.login"';
COMMENT ON COLUMN audit_logs.details IS 'Action-specific context. E.g., for search.query: {"query": "...", "results_count": 5, "latency_ms": 340}';

-- ---------------------------------------------------------------------------
-- ai_decision_logs
-- Detailed observability for every AI model call across the system.
-- Enables cost tracking, quality monitoring, and debugging per decision type.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_decision_logs (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    -- Linked conversation if this was a chat response decision
    conversation_id uuid        REFERENCES conversations (id) ON DELETE SET NULL,
    -- Linked message if this decision produced a specific message
    message_id      uuid        REFERENCES messages (id) ON DELETE SET NULL,
    -- Linked meeting if this decision was meeting summarization
    meeting_id      uuid        REFERENCES meetings (id) ON DELETE SET NULL,
    -- Decision category: "chat_response", "meeting_summary", "classification", "search", "title_generation"
    decision_type   text        NOT NULL,
    -- Full model ID used: "gpt-4o", "gpt-4o-mini", "text-embedding-3-small"
    model           text        NOT NULL,
    input_tokens    int         NOT NULL,
    output_tokens   int         NOT NULL,
    -- Calculated cost in USD at time of call using model pricing rates
    cost_usd        float       NOT NULL,
    -- Wall-clock latency from API request to last token received
    latency_ms      int         NOT NULL,
    -- Number of document_chunks rows included in the LLM context window
    chunks_used     int,
    -- Model-reported or derived confidence score (0.0-1.0); null for non-scored calls
    confidence      float,
    success         boolean     NOT NULL DEFAULT true,
    -- Error message if success = false
    error           text,
    created_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE ai_decision_logs IS 'Per-call observability for all AI model invocations. Feeds cost tracking and quality dashboards.';
COMMENT ON COLUMN ai_decision_logs.decision_type IS '"chat_response" | "meeting_summary" | "classification" | "search" | "title_generation" | "action_item_extraction"';
COMMENT ON COLUMN ai_decision_logs.cost_usd IS 'Calculated at insert time using current model pricing. Aggregate for billing and cost dashboards.';
COMMENT ON COLUMN ai_decision_logs.confidence IS 'Quality Agent output (0.0-1.0). Low values trigger review flag. Null when quality agent not invoked.';

-- ---------------------------------------------------------------------------
-- ai_feedback
-- User ratings on AI chat responses (thumbs up/down/correction).
-- Used for RLHF-style offline quality monitoring and fine-tuning signals.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_feedback (
    id                  uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    message_id          uuid        NOT NULL REFERENCES messages (id) ON DELETE CASCADE,
    conversation_id     uuid        NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    feedback_type       feedback_type_enum NOT NULL,
    -- Only populated when feedback_type = 'correction'; user's preferred answer
    correction_text     text,
    submitted_by        uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    -- Snapshot of the AI response at time of feedback; prevents drift if message is ever updated
    original_response   text        NOT NULL,
    created_at          timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE ai_feedback IS 'User quality ratings on AI responses. Aggregate to track model quality per org and feed offline improvement pipelines.';
COMMENT ON COLUMN ai_feedback.original_response IS 'Snapshot of message.content at feedback time. Stored separately in case message text changes.';
COMMENT ON COLUMN ai_feedback.correction_text IS 'User-provided correct answer when feedback_type=correction. Used for fine-tuning signal collection.';
