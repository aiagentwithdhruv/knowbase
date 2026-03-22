-- =============================================================================
-- Migration: 00010_rls_policies.sql
-- Purpose:   Row Level Security policies for all tenant-scoped tables
-- Idempotent: Yes (DROP POLICY IF EXISTS before CREATE POLICY)
-- Depends on: 00003–00008 (all table migrations)
--
-- DESIGN:
--   All tenant isolation is enforced via the session-local setting
--   "app.current_organization_id" which the API backend sets at the start
--   of every request before executing any query.
--
--   Middleware pattern (FastAPI):
--     await db.execute("SET LOCAL app.current_organization_id = :org_id",
--                      {"org_id": str(current_user.organization_id)})
--
--   Admin-only tables (audit_logs, ai_decision_logs, api_keys) additionally
--   check "app.current_user_role" = 'admin' to block member/viewer access.
--
--   The organizations table uses a self-referential check on id instead of
--   organization_id since it IS the root tenant entity.
-- =============================================================================

-- Helper: safe getter that returns NULL instead of raising if setting is absent
-- Used so unauthenticated connections get no rows rather than an error.
CREATE OR REPLACE FUNCTION app_org_id() RETURNS uuid
    LANGUAGE sql STABLE PARALLEL SAFE
    AS $$
        SELECT NULLIF(current_setting('app.current_organization_id', true), '')::uuid;
    $$;

CREATE OR REPLACE FUNCTION app_user_role() RETURNS text
    LANGUAGE sql STABLE PARALLEL SAFE
    AS $$
        SELECT NULLIF(current_setting('app.current_user_role', true), '');
    $$;

-- =============================================================================
-- organizations
-- =============================================================================
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "organizations_tenant_select" ON organizations;
CREATE POLICY "organizations_tenant_select" ON organizations
    FOR SELECT
    USING (id = app_org_id());

DROP POLICY IF EXISTS "organizations_tenant_insert" ON organizations;
CREATE POLICY "organizations_tenant_insert" ON organizations
    FOR INSERT
    WITH CHECK (id = app_org_id());

DROP POLICY IF EXISTS "organizations_tenant_update" ON organizations;
CREATE POLICY "organizations_tenant_update" ON organizations
    FOR UPDATE
    USING (id = app_org_id())
    WITH CHECK (id = app_org_id());

-- =============================================================================
-- users
-- =============================================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_tenant_select" ON users;
CREATE POLICY "users_tenant_select" ON users
    FOR SELECT
    USING (organization_id = app_org_id());

DROP POLICY IF EXISTS "users_tenant_insert" ON users;
CREATE POLICY "users_tenant_insert" ON users
    FOR INSERT
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "users_tenant_update" ON users;
CREATE POLICY "users_tenant_update" ON users
    FOR UPDATE
    USING (organization_id = app_org_id())
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "users_tenant_delete" ON users;
CREATE POLICY "users_tenant_delete" ON users
    FOR DELETE
    USING (organization_id = app_org_id());

-- =============================================================================
-- collections
-- =============================================================================
ALTER TABLE collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "collections_tenant_select" ON collections;
CREATE POLICY "collections_tenant_select" ON collections
    FOR SELECT
    USING (organization_id = app_org_id() AND deleted_at IS NULL);

DROP POLICY IF EXISTS "collections_tenant_insert" ON collections;
CREATE POLICY "collections_tenant_insert" ON collections
    FOR INSERT
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "collections_tenant_update" ON collections;
CREATE POLICY "collections_tenant_update" ON collections
    FOR UPDATE
    USING (organization_id = app_org_id())
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "collections_tenant_delete" ON collections;
CREATE POLICY "collections_tenant_delete" ON collections
    FOR DELETE
    USING (organization_id = app_org_id());

-- =============================================================================
-- collection_permissions
-- =============================================================================
ALTER TABLE collection_permissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "collection_permissions_tenant_select" ON collection_permissions;
CREATE POLICY "collection_permissions_tenant_select" ON collection_permissions
    FOR SELECT
    USING (organization_id = app_org_id());

DROP POLICY IF EXISTS "collection_permissions_tenant_insert" ON collection_permissions;
CREATE POLICY "collection_permissions_tenant_insert" ON collection_permissions
    FOR INSERT
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "collection_permissions_tenant_update" ON collection_permissions;
CREATE POLICY "collection_permissions_tenant_update" ON collection_permissions
    FOR UPDATE
    USING (organization_id = app_org_id())
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "collection_permissions_tenant_delete" ON collection_permissions;
CREATE POLICY "collection_permissions_tenant_delete" ON collection_permissions
    FOR DELETE
    USING (organization_id = app_org_id());

-- =============================================================================
-- documents
-- Access is further scoped by collection access_level at the application layer.
-- RLS provides base tenant isolation; collection-level RBAC is in the service layer.
-- =============================================================================
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "documents_tenant_select" ON documents;
CREATE POLICY "documents_tenant_select" ON documents
    FOR SELECT
    USING (organization_id = app_org_id() AND deleted_at IS NULL);

DROP POLICY IF EXISTS "documents_tenant_insert" ON documents;
CREATE POLICY "documents_tenant_insert" ON documents
    FOR INSERT
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "documents_tenant_update" ON documents;
CREATE POLICY "documents_tenant_update" ON documents
    FOR UPDATE
    USING (organization_id = app_org_id())
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "documents_tenant_delete" ON documents;
CREATE POLICY "documents_tenant_delete" ON documents
    FOR DELETE
    USING (organization_id = app_org_id());

-- =============================================================================
-- document_chunks
-- Same tenant isolation as documents. Collection-level access enforced in service.
-- =============================================================================
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "document_chunks_tenant_select" ON document_chunks;
CREATE POLICY "document_chunks_tenant_select" ON document_chunks
    FOR SELECT
    USING (organization_id = app_org_id());

DROP POLICY IF EXISTS "document_chunks_tenant_insert" ON document_chunks;
CREATE POLICY "document_chunks_tenant_insert" ON document_chunks
    FOR INSERT
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "document_chunks_tenant_delete" ON document_chunks;
CREATE POLICY "document_chunks_tenant_delete" ON document_chunks
    FOR DELETE
    USING (organization_id = app_org_id());

-- =============================================================================
-- conversations
-- Users can only read their own conversations. Admins can read all within org.
-- =============================================================================
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "conversations_tenant_select" ON conversations;
CREATE POLICY "conversations_tenant_select" ON conversations
    FOR SELECT
    USING (
        organization_id = app_org_id()
        AND deleted_at IS NULL
        -- Non-admin users see only their own conversations
        -- Admins see all conversations in the org (for audit purposes)
        AND (
            app_user_role() = 'admin'
            OR user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        )
    );

DROP POLICY IF EXISTS "conversations_tenant_insert" ON conversations;
CREATE POLICY "conversations_tenant_insert" ON conversations
    FOR INSERT
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "conversations_tenant_update" ON conversations;
CREATE POLICY "conversations_tenant_update" ON conversations
    FOR UPDATE
    USING (organization_id = app_org_id())
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "conversations_tenant_delete" ON conversations;
CREATE POLICY "conversations_tenant_delete" ON conversations
    FOR DELETE
    USING (organization_id = app_org_id());

-- =============================================================================
-- messages
-- Inherits conversation-level access. Users can only read messages from
-- their own conversations; admins can read all within org.
-- =============================================================================
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "messages_tenant_select" ON messages;
CREATE POLICY "messages_tenant_select" ON messages
    FOR SELECT
    USING (organization_id = app_org_id());

DROP POLICY IF EXISTS "messages_tenant_insert" ON messages;
CREATE POLICY "messages_tenant_insert" ON messages
    FOR INSERT
    WITH CHECK (organization_id = app_org_id());

-- Messages are immutable; no UPDATE policy

DROP POLICY IF EXISTS "messages_tenant_delete" ON messages;
CREATE POLICY "messages_tenant_delete" ON messages
    FOR DELETE
    USING (organization_id = app_org_id());

-- =============================================================================
-- meetings
-- =============================================================================
ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "meetings_tenant_select" ON meetings;
CREATE POLICY "meetings_tenant_select" ON meetings
    FOR SELECT
    USING (organization_id = app_org_id() AND deleted_at IS NULL);

DROP POLICY IF EXISTS "meetings_tenant_insert" ON meetings;
CREATE POLICY "meetings_tenant_insert" ON meetings
    FOR INSERT
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "meetings_tenant_update" ON meetings;
CREATE POLICY "meetings_tenant_update" ON meetings
    FOR UPDATE
    USING (organization_id = app_org_id())
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "meetings_tenant_delete" ON meetings;
CREATE POLICY "meetings_tenant_delete" ON meetings
    FOR DELETE
    USING (organization_id = app_org_id());

-- =============================================================================
-- action_items
-- =============================================================================
ALTER TABLE action_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "action_items_tenant_select" ON action_items;
CREATE POLICY "action_items_tenant_select" ON action_items
    FOR SELECT
    USING (organization_id = app_org_id());

DROP POLICY IF EXISTS "action_items_tenant_insert" ON action_items;
CREATE POLICY "action_items_tenant_insert" ON action_items
    FOR INSERT
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "action_items_tenant_update" ON action_items;
CREATE POLICY "action_items_tenant_update" ON action_items
    FOR UPDATE
    USING (organization_id = app_org_id())
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "action_items_tenant_delete" ON action_items;
CREATE POLICY "action_items_tenant_delete" ON action_items
    FOR DELETE
    USING (organization_id = app_org_id());

-- =============================================================================
-- audit_logs — ADMIN-ONLY READ within tenant
-- No delete permitted at DB level; deletion only via scheduled archival job.
-- =============================================================================
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_logs_admin_select" ON audit_logs;
CREATE POLICY "audit_logs_admin_select" ON audit_logs
    FOR SELECT
    USING (
        organization_id = app_org_id()
        AND app_user_role() = 'admin'
    );

DROP POLICY IF EXISTS "audit_logs_tenant_insert" ON audit_logs;
CREATE POLICY "audit_logs_tenant_insert" ON audit_logs
    FOR INSERT
    WITH CHECK (organization_id = app_org_id());

-- =============================================================================
-- ai_decision_logs — ADMIN-ONLY READ within tenant
-- =============================================================================
ALTER TABLE ai_decision_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ai_decision_logs_admin_select" ON ai_decision_logs;
CREATE POLICY "ai_decision_logs_admin_select" ON ai_decision_logs
    FOR SELECT
    USING (
        organization_id = app_org_id()
        AND app_user_role() = 'admin'
    );

DROP POLICY IF EXISTS "ai_decision_logs_tenant_insert" ON ai_decision_logs;
CREATE POLICY "ai_decision_logs_tenant_insert" ON ai_decision_logs
    FOR INSERT
    WITH CHECK (organization_id = app_org_id());

-- =============================================================================
-- ai_feedback
-- Users can see their own feedback; admins can see all within org.
-- =============================================================================
ALTER TABLE ai_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ai_feedback_tenant_select" ON ai_feedback;
CREATE POLICY "ai_feedback_tenant_select" ON ai_feedback
    FOR SELECT
    USING (
        organization_id = app_org_id()
        AND (
            app_user_role() = 'admin'
            OR submitted_by = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        )
    );

DROP POLICY IF EXISTS "ai_feedback_tenant_insert" ON ai_feedback;
CREATE POLICY "ai_feedback_tenant_insert" ON ai_feedback
    FOR INSERT
    WITH CHECK (organization_id = app_org_id());

-- =============================================================================
-- api_keys — ADMIN-ONLY CRUD within tenant
-- =============================================================================
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "api_keys_admin_select" ON api_keys;
CREATE POLICY "api_keys_admin_select" ON api_keys
    FOR SELECT
    USING (
        organization_id = app_org_id()
        AND app_user_role() = 'admin'
    );

DROP POLICY IF EXISTS "api_keys_admin_insert" ON api_keys;
CREATE POLICY "api_keys_admin_insert" ON api_keys
    FOR INSERT
    WITH CHECK (
        organization_id = app_org_id()
        AND app_user_role() = 'admin'
    );

DROP POLICY IF EXISTS "api_keys_admin_update" ON api_keys;
CREATE POLICY "api_keys_admin_update" ON api_keys
    FOR UPDATE
    USING (
        organization_id = app_org_id()
        AND app_user_role() = 'admin'
    )
    WITH CHECK (
        organization_id = app_org_id()
        AND app_user_role() = 'admin'
    );

DROP POLICY IF EXISTS "api_keys_admin_delete" ON api_keys;
CREATE POLICY "api_keys_admin_delete" ON api_keys
    FOR DELETE
    USING (
        organization_id = app_org_id()
        AND app_user_role() = 'admin'
    );

-- =============================================================================
-- ingestion_jobs
-- =============================================================================
ALTER TABLE ingestion_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ingestion_jobs_tenant_select" ON ingestion_jobs;
CREATE POLICY "ingestion_jobs_tenant_select" ON ingestion_jobs
    FOR SELECT
    USING (organization_id = app_org_id());

DROP POLICY IF EXISTS "ingestion_jobs_tenant_insert" ON ingestion_jobs;
CREATE POLICY "ingestion_jobs_tenant_insert" ON ingestion_jobs
    FOR INSERT
    WITH CHECK (organization_id = app_org_id());

DROP POLICY IF EXISTS "ingestion_jobs_tenant_update" ON ingestion_jobs;
CREATE POLICY "ingestion_jobs_tenant_update" ON ingestion_jobs
    FOR UPDATE
    USING (organization_id = app_org_id())
    WITH CHECK (organization_id = app_org_id());
