-- =============================================================================
-- Migration: 00006_meeting_tables.sql
-- Purpose:   Meeting intelligence tables for KnowBase
-- Tables:    meetings, action_items
-- Idempotent: Yes (CREATE TABLE IF NOT EXISTS)
-- Depends on: 00003_core_tables.sql, 00004_knowledge_tables.sql (collections)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- meetings
-- Recording upload + async transcription + AI summarization pipeline.
-- Transcripts are also chunked and embedded so meetings are searchable via RAG.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS meetings (
    id                      uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id         uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    -- Optional: link meeting to a collection so its transcript is included in collection search
    collection_id           uuid        REFERENCES collections (id) ON DELETE SET NULL,
    title                   text        NOT NULL,
    status                  meeting_status_enum NOT NULL DEFAULT 'pending',
    -- S3 object key where the audio/video file is stored
    recording_url           text        NOT NULL,
    file_size_bytes         bigint,
    -- Duration populated after transcription; used for cost estimation display
    duration_seconds        int,
    -- MIME type of the recording (e.g., "audio/mp4", "video/mp4", "audio/mpeg")
    mime_type               text,
    -- Full raw transcript text from Deepgram Nova-2
    transcript              text,
    -- GPT-4o generated executive summary of the meeting
    summary                 text,
    -- Structured: ["We decided to migrate to PostgreSQL", "Q2 budget approved at $500K"]
    key_decisions           jsonb,
    -- Structured: ["Architecture review", "Q2 roadmap", "Hiring plan"]
    topics_discussed        jsonb,
    -- Array of participant name strings detected from transcript or provided by uploader
    participants            jsonb,
    error_message           text,
    -- Must be explicitly acknowledged before recording is uploaded; required for compliance
    consent_acknowledged    boolean     NOT NULL DEFAULT false,
    uploaded_by             uuid        REFERENCES users (id) ON DELETE SET NULL,
    metadata                jsonb       NOT NULL DEFAULT '{}',
    created_at              timestamptz NOT NULL DEFAULT now(),
    updated_at              timestamptz NOT NULL DEFAULT now(),
    deleted_at              timestamptz
);

COMMENT ON TABLE meetings IS 'Meeting recordings processed through Deepgram STT then GPT-4o summarization. Transcripts are chunked and embedded into pgvector.';
COMMENT ON COLUMN meetings.recording_url IS 'S3 object key (not presigned URL). Generate presigned URL at read time. Format: {org_id}/meetings/{id}.{ext}';
COMMENT ON COLUMN meetings.key_decisions IS 'JSON array of decision strings extracted by GPT-4o. Displayed as a structured list in the meeting detail view.';
COMMENT ON COLUMN meetings.participants IS 'JSON array of participant names. May come from upload metadata or speaker diarization (post-MVP).';
COMMENT ON COLUMN meetings.consent_acknowledged IS 'Recording consent gate. Must be true before upload is accepted. Cannot be set to false after creation.';

-- ---------------------------------------------------------------------------
-- action_items
-- Task assignments extracted from meeting summaries by GPT-4o.
-- Can be linked to a users row if the assignee name matches a known user.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS action_items (
    id                  uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    meeting_id          uuid        NOT NULL REFERENCES meetings (id) ON DELETE CASCADE,
    -- Plain-text description of the action item (e.g., "Send updated proposal to client by Friday")
    text                text        NOT NULL,
    -- Raw name string as detected in transcript (e.g., "Dhruv"); used for display when user not matched
    assignee            text,
    -- Optional link to a users row if assignee name could be matched to a known user
    assignee_user_id    uuid        REFERENCES users (id) ON DELETE SET NULL,
    status              action_item_status_enum NOT NULL DEFAULT 'pending',
    due_date            date,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE action_items IS 'Tasks extracted from meeting transcripts by GPT-4o. Displayed in meeting detail view and optionally assigned to users.';
COMMENT ON COLUMN action_items.assignee IS 'Raw assignee name as detected from transcript. May not match any users row.';
COMMENT ON COLUMN action_items.assignee_user_id IS 'Linked users.id if assignee string was matched to a known user. Null if no match.';
