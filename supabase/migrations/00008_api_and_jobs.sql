-- =============================================================================
-- Migration: 00008_api_and_jobs.sql
-- Purpose:   API key management and async ingestion job tracking
-- Tables:    api_keys, ingestion_jobs
-- Idempotent: Yes (CREATE TABLE IF NOT EXISTS)
-- Depends on: 00003_core_tables.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- api_keys
-- Developer API key management. The raw key is never stored — only a SHA-256
-- hash and a short prefix for display. Admin-only CRUD via RLS.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS api_keys (
    id                  uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    -- Human-readable name for the key (e.g., "Production Ingest Bot", "CI Integration")
    name                text        NOT NULL,
    -- SHA-256 hash of the raw API key; used for lookup on every authenticated request
    key_hash            text        NOT NULL UNIQUE,
    -- First 8 characters of the raw key (e.g., "kb_live_"); displayed in UI for identification
    key_prefix          text        NOT NULL,
    -- Array of allowed operations: ["search", "ingest", "chat", "read"]
    scopes              jsonb       NOT NULL,
    rate_limit_hourly   int         NOT NULL DEFAULT 500,
    -- Null = never expires
    expires_at          timestamptz,
    -- Updated on every authenticated API call; used to detect stale/unused keys
    last_used_at        timestamptz,
    created_by          uuid        REFERENCES users (id) ON DELETE SET NULL,
    created_at          timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE api_keys IS 'API key registry. Raw keys are never stored — only SHA-256 hash. Admin-only access via RLS.';
COMMENT ON COLUMN api_keys.key_hash IS 'SHA-256(raw_key). Used for O(1) lookup on every API request. Never log or return hash to client.';
COMMENT ON COLUMN api_keys.key_prefix IS 'First 8 chars of raw key for UI display (e.g., "kb_live_"). Safe to display; cannot reverse to full key.';
COMMENT ON COLUMN api_keys.scopes IS 'JSON array of permitted operations. Validated at API middleware layer. E.g., ["search", "ingest"].';
COMMENT ON COLUMN api_keys.rate_limit_hourly IS 'Max requests per hour. Enforced via Redis sliding window counter keyed by key_hash.';

-- ---------------------------------------------------------------------------
-- ingestion_jobs
-- Tracks the lifecycle of async background jobs for document and meeting processing.
-- Workers poll this table and update status + progress as they run.
-- resource_type + resource_id form a polymorphic FK to documents or meetings.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ingestion_jobs (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    -- "document", "meeting", "url" — determines which table resource_id references
    resource_type   text        NOT NULL,
    -- UUID FK to documents.id or meetings.id depending on resource_type
    resource_id     uuid        NOT NULL,
    status          job_status_enum NOT NULL DEFAULT 'queued',
    -- 0.0 to 1.0; updated by worker at each pipeline stage for progress bars
    progress        float,
    error_message   text,
    -- Set by worker when it picks up the job from the Redis queue
    started_at      timestamptz,
    -- Set by worker on success or final failure
    completed_at    timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE ingestion_jobs IS 'Async job tracker for document ingestion and meeting transcription pipelines. Workers update status and progress.';
COMMENT ON COLUMN ingestion_jobs.resource_type IS '"document" | "meeting" | "url". Determines which table resource_id references (polymorphic FK).';
COMMENT ON COLUMN ingestion_jobs.resource_id IS 'UUID of the documents or meetings row being processed. Not a DB-level FK due to polymorphism.';
COMMENT ON COLUMN ingestion_jobs.progress IS '0.0-1.0 completion fraction. Stages: 0.1=queued, 0.3=parsing, 0.6=chunking, 0.8=embedding, 1.0=done.';
