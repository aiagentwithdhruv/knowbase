-- =============================================================================
-- Migration: 00012_seed.sql
-- Purpose:   Seed data for local development and demos
-- Idempotent: Yes (INSERT ... ON CONFLICT DO NOTHING)
-- Depends on: All prior migrations
-- WARNING:   Do NOT run this migration against production.
--            Use APP_ENV check in your CI/CD pipeline to gate this file.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Demo Organization
-- ---------------------------------------------------------------------------
INSERT INTO organizations (id, name, slug, plan, settings, max_users, max_documents)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'Demo Corp',
    'demo-corp',
    'pro',
    '{
        "default_model": "gpt-4o",
        "embedding_model": "text-embedding-3-small",
        "max_chunk_size": 1024,
        "chunk_overlap": 200,
        "hybrid_search_alpha": 0.6,
        "features": {
            "meetings": true,
            "api_access": true,
            "audit_log_export": true
        }
    }'::jsonb,
    100,
    50000
)
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Admin User
-- Note: id should be set to match the Supabase Auth uid after Auth signup.
-- For local dev, we use a fixed UUID; override via seed script before pushing to Supabase Auth.
-- ---------------------------------------------------------------------------
INSERT INTO users (id, organization_id, email, display_name, role, department, is_active)
VALUES (
    '00000000-0000-0000-0000-000000000010',
    '00000000-0000-0000-0000-000000000001',
    'admin@demo.com',
    'Demo Admin',
    'admin',
    'Engineering',
    true
)
ON CONFLICT (organization_id, email) DO NOTHING;

-- Department Head user
INSERT INTO users (id, organization_id, email, display_name, role, department, is_active)
VALUES (
    '00000000-0000-0000-0000-000000000011',
    '00000000-0000-0000-0000-000000000001',
    'hr@demo.com',
    'HR Head',
    'department_head',
    'Human Resources',
    true
)
ON CONFLICT (organization_id, email) DO NOTHING;

-- Regular member
INSERT INTO users (id, organization_id, email, display_name, role, department, is_active)
VALUES (
    '00000000-0000-0000-0000-000000000012',
    '00000000-0000-0000-0000-000000000001',
    'employee@demo.com',
    'Demo Employee',
    'member',
    'Engineering',
    true
)
ON CONFLICT (organization_id, email) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Sample Collections
-- ---------------------------------------------------------------------------

-- 1. Engineering Docs — open to the whole org
INSERT INTO collections (id, organization_id, name, description, access_level, department, icon, color, created_by)
VALUES (
    '00000000-0000-0000-0000-000000000020',
    '00000000-0000-0000-0000-000000000001',
    'Engineering Docs',
    'Architecture decisions, runbooks, API specs, and technical design documents.',
    'organization',
    NULL,
    'Code2',         -- Lucide icon name
    '#0A66C2',       -- brand blue
    '00000000-0000-0000-0000-000000000010'
)
ON CONFLICT (id) DO NOTHING;

-- 2. HR Policies — department-scoped to Human Resources
INSERT INTO collections (id, organization_id, name, description, access_level, department, icon, color, created_by)
VALUES (
    '00000000-0000-0000-0000-000000000021',
    '00000000-0000-0000-0000-000000000001',
    'HR Policies',
    'Employee handbook, leave policies, benefits, and compliance documents.',
    'department',
    'Human Resources',
    'Users',         -- Lucide icon name
    '#057642',       -- success green
    '00000000-0000-0000-0000-000000000011'
)
ON CONFLICT (id) DO NOTHING;

-- 3. Product Specs — restricted access (requires explicit collection_permissions row)
INSERT INTO collections (id, organization_id, name, description, access_level, department, icon, color, created_by)
VALUES (
    '00000000-0000-0000-0000-000000000022',
    '00000000-0000-0000-0000-000000000001',
    'Product Specs',
    'PRDs, feature specs, competitive analysis, and roadmap documents. Restricted to product leads.',
    'restricted',
    NULL,
    'FileText',      -- Lucide icon name
    '#B45309',       -- warning amber
    '00000000-0000-0000-0000-000000000010'
)
ON CONFLICT (id) DO NOTHING;

-- Grant admin read+write on the restricted Product Specs collection
INSERT INTO collection_permissions (id, organization_id, collection_id, user_id, permission, granted_by)
VALUES (
    '00000000-0000-0000-0000-000000000030',
    '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000022',
    '00000000-0000-0000-0000-000000000010',
    'admin',
    '00000000-0000-0000-0000-000000000010'
)
ON CONFLICT (collection_id, user_id) DO NOTHING;
