-- =============================================================================
-- Migration: 00002_enums.sql
-- Purpose:   Create all application enums for KnowBase
-- Idempotent: Yes (DO $$ IF NOT EXISTS guard)
-- =============================================================================

-- User roles within an organization
DO $$ BEGIN
    CREATE TYPE user_role_enum AS ENUM (
        'admin',            -- Full organization control
        'department_head',  -- Manages department collections and users
        'member',           -- Standard employee access
        'viewer',           -- Read-only access
        'api'               -- API key service account
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Organization subscription plan
DO $$ BEGIN
    CREATE TYPE org_plan_enum AS ENUM (
        'starter',      -- Up to 10 users, 1,000 documents
        'pro',          -- Up to 100 users, 50,000 documents
        'enterprise'    -- Unlimited users and documents
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- How a document was ingested into the system
DO $$ BEGIN
    CREATE TYPE source_type_enum AS ENUM (
        'upload',   -- File uploaded directly by user
        'url',      -- Scraped from a web URL
        'api'       -- Pushed via developer API
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Async document ingestion pipeline status
DO $$ BEGIN
    CREATE TYPE document_status_enum AS ENUM (
        'pending',      -- Queued, not yet started
        'processing',   -- Actively parsing, chunking, embedding
        'ready',        -- Indexed and searchable
        'failed'        -- Processing error; see error_message
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Async meeting processing pipeline status
DO $$ BEGIN
    CREATE TYPE meeting_status_enum AS ENUM (
        'pending',       -- Uploaded, not yet started
        'transcribing',  -- Deepgram STT in progress
        'summarizing',   -- GPT-4o summary + action item extraction
        'ready',         -- Fully processed and searchable
        'failed'         -- Processing error; see error_message
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Chat conversation lifecycle
DO $$ BEGIN
    CREATE TYPE conversation_status_enum AS ENUM (
        'active',   -- Ongoing conversation
        'archived'  -- User archived; hidden from default view
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Chat message sender role (mirrors OpenAI convention)
DO $$ BEGIN
    CREATE TYPE message_role_enum AS ENUM (
        'user',       -- Message from the human user
        'assistant',  -- Message from the AI
        'system'      -- System prompt or injected context
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Action item completion lifecycle
DO $$ BEGIN
    CREATE TYPE action_item_status_enum AS ENUM (
        'pending',      -- Not yet started
        'in_progress',  -- Actively being worked on
        'completed'     -- Done
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Collection visibility scope
DO $$ BEGIN
    CREATE TYPE access_level_enum AS ENUM (
        'organization', -- All members of the org can read
        'department',   -- Only members of a specific department
        'restricted'    -- Only users explicitly granted via collection_permissions
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Granular permission level for collection_permissions
DO $$ BEGIN
    CREATE TYPE permission_enum AS ENUM (
        'read',   -- View documents and search
        'write',  -- Upload, edit, delete documents
        'admin'   -- Manage collection settings and permissions
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- User feedback rating on AI chat responses
DO $$ BEGIN
    CREATE TYPE feedback_type_enum AS ENUM (
        'thumbs_up',    -- Helpful response
        'thumbs_down',  -- Unhelpful response
        'correction'    -- User provided corrected answer
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Async ingestion job status
DO $$ BEGIN
    CREATE TYPE job_status_enum AS ENUM (
        'queued',      -- In Redis queue, not yet picked up
        'processing',  -- Worker actively processing
        'completed',   -- Successfully finished
        'failed'       -- Unrecoverable error; see error_message
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
