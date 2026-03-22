-- =============================================================================
-- Migration: 00003_core_tables.sql
-- Purpose:   Core identity and organization tables for KnowBase
-- Tables:    organizations, users, collections
-- Idempotent: Yes (CREATE TABLE IF NOT EXISTS)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- organizations
-- Root of multi-tenant hierarchy. One row per customer org.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS organizations (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    name            text        NOT NULL,
    -- URL-safe identifier used in API paths and subdomains
    slug            text        NOT NULL UNIQUE,
    plan            org_plan_enum NOT NULL DEFAULT 'starter',
    -- Flexible config: AI model overrides, rate limits, feature flags
    settings        jsonb       NOT NULL DEFAULT '{}',
    -- Enforced at application layer against users count
    max_users       int         NOT NULL DEFAULT 10,
    -- Enforced at application layer against documents count
    max_documents   int         NOT NULL DEFAULT 1000,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE organizations IS 'Root tenant entity; every other row is scoped to an organization.';
COMMENT ON COLUMN organizations.slug IS 'Lowercase, hyphenated, URL-safe identifier. Immutable after creation.';
COMMENT ON COLUMN organizations.settings IS 'Arbitrary JSON config: {"default_model": "gpt-4o", "max_chunk_size": 1024, "features": {...}}';

-- ---------------------------------------------------------------------------
-- users
-- Employees and admins. id is intentionally set to match Supabase Auth uid.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    email           text        NOT NULL,
    display_name    text        NOT NULL,
    role            user_role_enum NOT NULL DEFAULT 'member',
    -- Used for department-scoped collection access (matches access_level_enum='department')
    department      text,
    avatar_url      text,
    is_active       boolean     NOT NULL DEFAULT true,
    -- Updated on login for activity tracking
    last_login_at   timestamptz,
    -- Arbitrary extension data: timezone, preferences, SSO attributes
    metadata        jsonb       NOT NULL DEFAULT '{}',
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),

    -- One email address per organization (not globally unique — same person can be in 2 orgs)
    CONSTRAINT users_org_email_unique UNIQUE (organization_id, email)
);

COMMENT ON TABLE users IS 'Identity table for all human users and API service accounts within an org. id should match Supabase Auth uid.';
COMMENT ON COLUMN users.department IS 'Department name string; must match collections.department for department-scoped access.';
COMMENT ON COLUMN users.is_active IS 'Soft-disable without deleting; inactive users cannot authenticate.';

-- ---------------------------------------------------------------------------
-- collections
-- Logical groups of documents (e.g., "Engineering Docs", "HR Policies").
-- Supports soft delete so document counts and references remain intact.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS collections (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid        NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
    name            text        NOT NULL,
    description     text,
    access_level    access_level_enum NOT NULL DEFAULT 'organization',
    -- Required when access_level = 'department'; must match users.department
    department      text,
    -- Icon identifier string (e.g., Lucide icon name or emoji)
    icon            text,
    -- Hex color for UI display (e.g., "#0A66C2")
    color           text,
    -- Denormalized count maintained by trigger; avoids COUNT(*) on documents at query time
    document_count  int         NOT NULL DEFAULT 0,
    metadata        jsonb       NOT NULL DEFAULT '{}',
    created_by      uuid        REFERENCES users (id) ON DELETE SET NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    -- Soft delete: filter WHERE deleted_at IS NULL in all queries
    deleted_at      timestamptz
);

COMMENT ON TABLE collections IS 'Organizational groupings for documents. Access controlled by access_level and department.';
COMMENT ON COLUMN collections.access_level IS 'organization=all members, department=dept match, restricted=explicit collection_permissions row required.';
COMMENT ON COLUMN collections.document_count IS 'Denormalized; maintained by update_document_count() trigger. Do not update directly.';
COMMENT ON COLUMN collections.deleted_at IS 'Non-null = soft deleted. All queries must filter WHERE deleted_at IS NULL.';
