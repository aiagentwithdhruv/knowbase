# Database Schema: KnowBase — Enterprise AI Knowledge Copilot

## Overview

The application uses **Supabase (PostgreSQL + pgvector)** as the primary data store. This document describes the logical schema for KnowBase. All schema changes must be applied via migrations. Data is consumed by **Admin Panel** (web) and **Employee UI** (web); auth and RBAC scope access per interface. See docs/PRD.md.

---

## Conventions

- **Primary keys:** UUID `id` for all main entities.
- **Timestamps:** `created_at`, `updated_at` (timestamptz) on all core tables.
- **Soft delete:** Use `deleted_at` (timestamptz, nullable) where soft delete is required; filter in queries.
- **Tenancy:** Include `organization_id` where multi-tenant isolation is required; enforce via RLS.
- **Indexes:** Add indexes for foreign keys, common filters (status, organization_id, created_at), and search.

---

## Core Entities

### organizations

- **Purpose:** Multi-tenant isolation; one row per customer organization.
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| name | text | NOT NULL | Organization display name |
| slug | text | NOT NULL, UNIQUE | URL-friendly identifier |
| plan | org_plan_enum | NOT NULL, default 'starter' | starter, pro, enterprise |
| settings | jsonb | default '{}' | AI config, rate limits, features |
| max_users | int | NOT NULL, default 10 | Per-plan user limit |
| max_documents | int | NOT NULL, default 1000 | Per-plan document limit |
| created_at | timestamptz | NOT NULL, default now() | |
| updated_at | timestamptz | NOT NULL, default now() | |

- **Indexes:** `slug` (unique).

### users

- **Purpose:** Identity for admins, department heads, and employees.
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | Links to Supabase Auth |
| organization_id | uuid | FK → organizations, NOT NULL | |
| email | text | NOT NULL | |
| display_name | text | NOT NULL | |
| role | user_role_enum | NOT NULL, default 'member' | admin, department_head, member, viewer |
| department | text | nullable | Department name |
| avatar_url | text | nullable | |
| is_active | boolean | NOT NULL, default true | |
| last_login_at | timestamptz | nullable | |
| metadata | jsonb | default '{}' | |
| created_at | timestamptz | NOT NULL, default now() | |
| updated_at | timestamptz | NOT NULL, default now() | |

- **Indexes:** `organization_id`, `email` (unique per org), `role`, `department`.

### collections

- **Purpose:** Organize documents into logical groups (e.g., "Engineering Docs", "HR Policies").
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| organization_id | uuid | FK → organizations, NOT NULL | |
| name | text | NOT NULL | |
| description | text | nullable | |
| access_level | access_level_enum | NOT NULL, default 'organization' | organization, department, restricted |
| department | text | nullable | If access_level = department |
| icon | text | nullable | Icon identifier |
| color | text | nullable | Hex color |
| document_count | int | NOT NULL, default 0 | Denormalized count |
| metadata | jsonb | default '{}' | |
| created_by | uuid | FK → users | |
| created_at | timestamptz | NOT NULL, default now() | |
| updated_at | timestamptz | NOT NULL, default now() | |
| deleted_at | timestamptz | nullable | Soft delete |

- **Indexes:** `organization_id`, `access_level`, `department`, `created_at`.

### documents

- **Purpose:** Source document for RAG (uploaded files, scraped URLs).
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| organization_id | uuid | FK → organizations, NOT NULL | |
| collection_id | uuid | FK → collections, NOT NULL | |
| title | text | NOT NULL | |
| source_type | source_type_enum | NOT NULL | upload, url, api |
| source_ref | text | nullable | URL or S3 path |
| mime_type | text | nullable | application/pdf, etc. |
| file_size_bytes | bigint | nullable | |
| status | document_status_enum | NOT NULL, default 'pending' | pending, processing, ready, failed |
| error_message | text | nullable | Error details if failed |
| chunk_count | int | NOT NULL, default 0 | |
| version | int | NOT NULL, default 1 | |
| metadata | jsonb | default '{}' | author, department, tags |
| uploaded_by | uuid | FK → users | |
| created_at | timestamptz | NOT NULL, default now() | |
| updated_at | timestamptz | NOT NULL, default now() | |
| deleted_at | timestamptz | nullable | Soft delete |

- **Indexes:** `organization_id`, `collection_id`, `status`, `source_type`, `created_at`.

### document_chunks

- **Purpose:** Chunked text with embedding for vector search.
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| organization_id | uuid | FK → organizations, NOT NULL | |
| document_id | uuid | FK → documents, NOT NULL | |
| content | text | NOT NULL | Chunk text content |
| embedding | vector(1536) | NOT NULL | pgvector, matches embedding model |
| chunk_index | int | NOT NULL | Order within document |
| page | int | nullable | Page number in source |
| section | text | nullable | Section heading |
| token_count | int | nullable | Token count of chunk |
| metadata | jsonb | default '{}' | Additional metadata |
| created_at | timestamptz | NOT NULL, default now() | |

- **Indexes:** `document_id`, `organization_id`; **vector index** on `embedding` (ivfflat or hnsw for similarity search); `(organization_id, document_id)` composite.

### conversations

- **Purpose:** Chat conversation thread between user and AI.
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| organization_id | uuid | FK → organizations, NOT NULL | |
| user_id | uuid | FK → users, NOT NULL | |
| title | text | nullable | Auto-generated from first message |
| status | conversation_status_enum | NOT NULL, default 'active' | active, archived |
| message_count | int | NOT NULL, default 0 | Denormalized count |
| last_message_at | timestamptz | nullable | |
| metadata | jsonb | default '{}' | |
| created_at | timestamptz | NOT NULL, default now() | |
| updated_at | timestamptz | NOT NULL, default now() | |
| deleted_at | timestamptz | nullable | Soft delete |

- **Indexes:** `organization_id`, `user_id`, `status`, `created_at`, `last_message_at`.

### messages

- **Purpose:** Individual message in a conversation (user or AI).
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| organization_id | uuid | FK → organizations, NOT NULL | |
| conversation_id | uuid | FK → conversations, NOT NULL | |
| role | message_role_enum | NOT NULL | user, assistant, system |
| content | text | NOT NULL | Message text |
| citations | jsonb | nullable | Array of citation objects |
| tokens_used | int | nullable | Total tokens for AI response |
| model | text | nullable | Model used (e.g., gpt-4o) |
| latency_ms | int | nullable | Response generation time |
| cost_usd | float | nullable | Estimated cost |
| metadata | jsonb | default '{}' | |
| created_at | timestamptz | NOT NULL, default now() | |

- **Indexes:** `conversation_id`, `organization_id`, `created_at`.

### meetings

- **Purpose:** Meeting recording with transcription and AI summary.
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| organization_id | uuid | FK → organizations, NOT NULL | |
| collection_id | uuid | FK → collections, nullable | Optional collection for organizing |
| title | text | NOT NULL | |
| status | meeting_status_enum | NOT NULL, default 'pending' | pending, transcribing, summarizing, ready, failed |
| recording_url | text | NOT NULL | S3 URL |
| file_size_bytes | bigint | nullable | |
| duration_seconds | int | nullable | |
| mime_type | text | nullable | |
| transcript | text | nullable | Full transcript |
| summary | text | nullable | AI-generated summary |
| key_decisions | jsonb | nullable | Array of decision strings |
| topics_discussed | jsonb | nullable | Array of topic strings |
| participants | jsonb | nullable | Array of participant names |
| error_message | text | nullable | Error details if failed |
| consent_acknowledged | boolean | NOT NULL, default false | |
| uploaded_by | uuid | FK → users | |
| metadata | jsonb | default '{}' | |
| created_at | timestamptz | NOT NULL, default now() | |
| updated_at | timestamptz | NOT NULL, default now() | |
| deleted_at | timestamptz | nullable | Soft delete |

- **Indexes:** `organization_id`, `status`, `collection_id`, `created_at`.

### action_items

- **Purpose:** Action items extracted from meeting summaries.
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| organization_id | uuid | FK → organizations, NOT NULL | |
| meeting_id | uuid | FK → meetings, NOT NULL | |
| text | text | NOT NULL | Action item description |
| assignee | text | nullable | Detected assignee name |
| assignee_user_id | uuid | FK → users, nullable | Linked user if matched |
| status | action_item_status_enum | NOT NULL, default 'pending' | pending, in_progress, completed |
| due_date | date | nullable | |
| created_at | timestamptz | NOT NULL, default now() | |
| updated_at | timestamptz | NOT NULL, default now() | |

- **Indexes:** `meeting_id`, `organization_id`, `status`, `assignee_user_id`.

---

## Supporting Tables

### audit_logs

- **Purpose:** Audit trail for every query, access, and admin action.
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| organization_id | uuid | FK → organizations, NOT NULL | |
| actor_id | uuid | FK → users, nullable | null for system actions |
| action | text | NOT NULL | e.g., search.query, document.upload, meeting.create |
| resource_type | text | nullable | document, collection, meeting, conversation |
| resource_id | uuid | nullable | |
| details | jsonb | default '{}' | Action-specific details |
| ip | text | nullable | |
| created_at | timestamptz | NOT NULL, default now() | |

- **Indexes:** `organization_id`, `actor_id`, `action`, `resource_type`, `created_at`.
- **Retention:** Partition by month; archive after 12 months.

### ai_decision_logs

- **Purpose:** Audit trail for every AI decision (model, tokens, cost, response quality).
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| organization_id | uuid | FK → organizations, NOT NULL | |
| conversation_id | uuid | FK → conversations, nullable | |
| message_id | uuid | FK → messages, nullable | |
| meeting_id | uuid | FK → meetings, nullable | |
| decision_type | text | NOT NULL | chat_response, meeting_summary, classification, search |
| model | text | NOT NULL | e.g., gpt-4o, text-embedding-3-small |
| input_tokens | int | NOT NULL | |
| output_tokens | int | NOT NULL | |
| cost_usd | float | NOT NULL | |
| latency_ms | int | NOT NULL | |
| chunks_used | int | nullable | Number of RAG chunks in context |
| confidence | float | nullable | 0.0-1.0 |
| success | boolean | NOT NULL, default true | |
| error | text | nullable | |
| created_at | timestamptz | NOT NULL, default now() | |

- **Indexes:** `organization_id`, `decision_type`, `conversation_id`, `created_at`.

### ai_feedback

- **Purpose:** User feedback on AI responses for continuous improvement.
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| organization_id | uuid | FK → organizations, NOT NULL | |
| message_id | uuid | FK → messages, NOT NULL | |
| conversation_id | uuid | FK → conversations, NOT NULL | |
| feedback_type | feedback_type_enum | NOT NULL | thumbs_up, thumbs_down, correction |
| correction_text | text | nullable | User's correction |
| submitted_by | uuid | FK → users, NOT NULL | |
| original_response | text | NOT NULL | AI response being rated |
| created_at | timestamptz | NOT NULL, default now() | |

- **Indexes:** `organization_id`, `feedback_type`, `conversation_id`, `created_at`.

### api_keys

- **Purpose:** API key management for developer/integration access.
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| organization_id | uuid | FK → organizations, NOT NULL | |
| name | text | NOT NULL | Key description |
| key_hash | text | NOT NULL | SHA-256 hash of key |
| key_prefix | text | NOT NULL | First 8 chars for display |
| scopes | jsonb | NOT NULL | ["search", "ingest", "chat"] |
| rate_limit_hourly | int | NOT NULL, default 500 | |
| expires_at | timestamptz | nullable | |
| last_used_at | timestamptz | nullable | |
| created_by | uuid | FK → users | |
| created_at | timestamptz | NOT NULL, default now() | |

- **Indexes:** `organization_id`, `key_hash` (unique, for lookup), `key_prefix`.

### collection_permissions

- **Purpose:** Fine-grained access control per collection per user.
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| organization_id | uuid | FK → organizations, NOT NULL | |
| collection_id | uuid | FK → collections, NOT NULL | |
| user_id | uuid | FK → users, NOT NULL | |
| permission | permission_enum | NOT NULL | read, write, admin |
| granted_by | uuid | FK → users | |
| created_at | timestamptz | NOT NULL, default now() | |

- **Indexes:** `(collection_id, user_id)` unique composite, `organization_id`.

### ingestion_jobs

- **Purpose:** Track async ingestion pipeline jobs (documents and meetings).
- **Columns:**

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | uuid | PK, default gen_random_uuid() | |
| organization_id | uuid | FK → organizations, NOT NULL | |
| resource_type | text | NOT NULL | document, meeting, url |
| resource_id | uuid | NOT NULL | FK to documents or meetings |
| status | job_status_enum | NOT NULL, default 'queued' | queued, processing, completed, failed |
| progress | float | nullable | 0.0-1.0 |
| error_message | text | nullable | |
| started_at | timestamptz | nullable | |
| completed_at | timestamptz | nullable | |
| created_at | timestamptz | NOT NULL, default now() | |

- **Indexes:** `organization_id`, `status`, `resource_type`, `created_at`.

---

## Enums (PostgreSQL)

```sql
CREATE TYPE user_role_enum AS ENUM ('admin', 'department_head', 'member', 'viewer', 'api');
CREATE TYPE org_plan_enum AS ENUM ('starter', 'pro', 'enterprise');
CREATE TYPE source_type_enum AS ENUM ('upload', 'url', 'api');
CREATE TYPE document_status_enum AS ENUM ('pending', 'processing', 'ready', 'failed');
CREATE TYPE meeting_status_enum AS ENUM ('pending', 'transcribing', 'summarizing', 'ready', 'failed');
CREATE TYPE conversation_status_enum AS ENUM ('active', 'archived');
CREATE TYPE message_role_enum AS ENUM ('user', 'assistant', 'system');
CREATE TYPE action_item_status_enum AS ENUM ('pending', 'in_progress', 'completed');
CREATE TYPE access_level_enum AS ENUM ('organization', 'department', 'restricted');
CREATE TYPE permission_enum AS ENUM ('read', 'write', 'admin');
CREATE TYPE feedback_type_enum AS ENUM ('thumbs_up', 'thumbs_down', 'correction');
CREATE TYPE job_status_enum AS ENUM ('queued', 'processing', 'completed', 'failed');
```

---

## Row Level Security (RLS)

Enable RLS on all tenant-scoped tables. Policy pattern:

```sql
-- Example for documents table
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tenant isolation" ON documents
  USING (organization_id = current_setting('app.current_organization_id')::uuid);

CREATE POLICY "Insert own org" ON documents
  FOR INSERT
  WITH CHECK (organization_id = current_setting('app.current_organization_id')::uuid);
```

**Apply to:** organizations (via id), users, collections, documents, document_chunks, conversations, messages, meetings, action_items, audit_logs, ai_decision_logs, ai_feedback, api_keys, collection_permissions, ingestion_jobs.

**Special rules:**
- `collection_permissions` + collection `access_level`: restrict document read access based on user's department and explicit permissions.
- `audit_logs` and `ai_decision_logs`: admin-only read access within tenant.
- `api_keys`: admin-only CRUD within tenant.

---

## Relationships Diagram

```
organizations
  |-- users (organization_id)
  |-- collections (organization_id)
  |     |-- documents (collection_id)
  |     |     |-- document_chunks (document_id)
  |     |-- collection_permissions (collection_id, user_id)
  |-- conversations (organization_id, user_id)
  |     |-- messages (conversation_id)
  |-- meetings (organization_id, collection_id)
  |     |-- action_items (meeting_id)
  |-- audit_logs (organization_id, actor_id)
  |-- ai_decision_logs (organization_id, conversation_id, message_id, meeting_id)
  |-- ai_feedback (organization_id, message_id, conversation_id)
  |-- api_keys (organization_id)
  |-- ingestion_jobs (organization_id)
```

---

## References

- **PRD:** docs/PRD.md
- **Architecture:** docs/ARCHITECTURE.md
- **API:** docs/API_SPEC.md
- **Deployment:** docs/DEPLOYMENT.md
