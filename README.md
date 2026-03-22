# KnowBase — Enterprise AI Knowledge Copilot

KnowBase is an enterprise-grade SaaS platform that turns scattered documents, wikis, and meeting recordings into a searchable, AI-powered knowledge base. Employees ask questions in natural language; KnowBase retrieves the right sources and answers with citations.

Part of the **Zero-to-Production AI Product Engineering** course (Project P8).

---

## What It Does

- **Document Ingestion** — Upload PDFs, DOCX, and TXT files; KnowBase parses, chunks, and embeds them into pgvector.
- **RAG-Powered Chat** — Streamed AI answers with inline source citations. Hybrid search (vector + BM25) for best retrieval quality.
- **Meeting Intelligence** — Upload MP4/MP3 recordings; Deepgram transcribes, GPT-4o summarizes, action items are extracted automatically.
- **Collections** — Organize knowledge by department or topic with access controls (org-wide, department, or restricted).
- **Admin Panel** — Manage users, collections, AI settings, ingestion jobs, costs, and audit logs.
- **Full Audit Trail** — Every search, access, and AI decision is logged with model, token count, cost, and latency.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14+, TypeScript, Tailwind CSS |
| Backend | Python 3.11+, FastAPI, Pydantic v2 |
| Database | Supabase (PostgreSQL 15 + pgvector) |
| Cache / Queue | Redis 7 |
| AI — LLM | OpenAI GPT-4o (reasoning), GPT-4o-mini (classification) |
| AI — Embeddings | OpenAI text-embedding-3-small (1536 dims) |
| AI — STT | Deepgram Nova-2 (meeting transcription) |
| Storage | AWS S3 (documents, recordings) |
| Auth | Supabase Auth + JWT, RBAC |
| Deployment | Docker, AWS ECS Fargate + ALB |

---

## Setup

### Prerequisites

- Docker and Docker Compose
- Node.js 20+
- Python 3.11+
- [Supabase CLI](https://supabase.com/docs/guides/cli)
- Supabase project (or local instance via `supabase start`)

### 1. Clone and configure environment

```bash
git clone https://github.com/aiagentwithdhruv/knowbase
cd knowbase
cp .env.example .env
```

Edit `.env` with your credentials:

```env
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
DATABASE_URL=postgresql://postgres:password@db.your-project.supabase.co:5432/postgres

# OpenAI
OPENAI_API_KEY=sk-...

# Deepgram (meeting transcription)
DEEPGRAM_API_KEY=...

# AWS S3
AWS_S3_BUCKET=knowbase-documents
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1

# App
APP_ENV=development
JWT_SECRET=your-jwt-secret-min-32-chars
FRONTEND_URL=http://localhost:3000
```

### 2. Run database migrations

```bash
# Option A: Against a hosted Supabase project
supabase db push

# Option B: Local Supabase instance
supabase start
supabase db push

# Seed demo data (development only — never run in production)
supabase db reset   # or manually: psql $DATABASE_URL -f supabase/migrations/00012_seed.sql
```

### 3. Start with Docker Compose

```bash
docker compose up
```

Services start at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs (Swagger): http://localhost:8000/docs
- Supabase Studio (local): http://localhost:54323

### 4. Manual startup (without Docker)

```bash
# Terminal 1 — Redis
docker run -p 6379:6379 redis:7-alpine

# Terminal 2 — Backend API
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 3 — Background Workers
cd backend
python -m app.workers.main

# Terminal 4 — Frontend
cd frontend
npm install
npm run dev
```

---

## Development Workflow

### Running tests

```bash
# Backend
cd backend && pytest -v

# Frontend
cd frontend && npm test

# Frontend type check
cd frontend && npm run type-check
```

### Applying new migrations

Create a new SQL file in `supabase/migrations/` following the `NNNNN_description.sql` naming convention, then:

```bash
supabase db push
```

All migrations are idempotent — safe to run multiple times.

### Working with the RAG pipeline

The core RAG function is `match_documents()` in migration `00011_functions.sql`. Call it from `rag_service.py`:

```python
result = await db.execute(
    """
    SELECT * FROM match_documents(
        :query_embedding,
        :organization_id,
        :match_count,
        :match_threshold
    )
    """,
    {
        "query_embedding": embedding.tolist(),
        "organization_id": str(org_id),
        "match_count": 10,
        "match_threshold": 0.70
    }
)
```

---

## Project Structure

```
knowledge-copilot/
  backend/
    app/
      main.py               # FastAPI application entry
      core/                 # Config, security, middleware, exceptions
      routes/               # Thin HTTP handlers (auth, chat, search, knowledge, meetings, admin, analytics, audit)
      services/             # Business logic (chat, rag, ingestion, meeting, collection, analytics, audit)
      repositories/         # Database access layer (document_repo, chunk_repo, conversation_repo, ...)
      schemas/              # Pydantic v2 request/response models
      integrations/         # OpenAI, Deepgram, Supabase, Redis, S3 clients
      workers/              # Async background workers (ingestion, transcription, summarization)
      tests/
    requirements.txt
    Dockerfile
  frontend/
    app/
      (auth)/               # Login, signup pages
      (employee)/           # Chat, search, documents, meetings
      (admin)/              # Dashboard, collections, users, settings, audit
    components/             # Shared UI components (chat, documents, meetings, analytics, admin)
    hooks/                  # useWebSocket, useAuth, useSearch, useDocuments, useMeetings
    lib/                    # API client, constants, utilities
    services/               # API call modules per domain
    types/                  # Shared TypeScript type definitions
    Dockerfile
  supabase/
    migrations/
      00001_extensions.sql  # uuid-ossp, vector, pg_trgm
      00002_enums.sql       # 12 PostgreSQL enums
      00003_core_tables.sql # organizations, users, collections
      00004_knowledge_tables.sql # documents, document_chunks, collection_permissions
      00005_chat_tables.sql # conversations, messages
      00006_meeting_tables.sql   # meetings, action_items
      00007_audit_tables.sql     # audit_logs, ai_decision_logs, ai_feedback
      00008_api_and_jobs.sql     # api_keys, ingestion_jobs
      00009_indexes.sql          # All performance indexes (incl. HNSW vector index)
      00010_rls_policies.sql     # Row Level Security on all tables
      00011_functions.sql        # match_documents(), triggers, set_updated_at()
      00012_seed.sql             # Demo org, users, collections (dev only)
    config.toml             # Supabase local dev config
  docker-compose.yml        # Backend + Frontend + Redis + Worker
  docs/
    PRD.md
    ARCHITECTURE.md
    API_SPEC.md
    DB_SCHEMA.md
    DEPLOYMENT.md
  CLAUDE.md                 # Engineering rules and project context
```

---

## Database Schema Overview

15 tables across 6 groups:

| Group | Tables |
|-------|--------|
| Core | `organizations`, `users`, `collections` |
| Knowledge | `documents`, `document_chunks`, `collection_permissions` |
| Chat | `conversations`, `messages` |
| Meetings | `meetings`, `action_items` |
| Audit | `audit_logs`, `ai_decision_logs`, `ai_feedback` |
| Infrastructure | `api_keys`, `ingestion_jobs` |

Key design decisions:
- Multi-tenant isolation via `organization_id` on every table + RLS policies
- `document_chunks.embedding vector(1536)` with HNSW index for sub-100ms similarity search
- Denormalized `document_count` and `message_count` maintained by triggers
- Soft delete via `deleted_at` on documents, collections, conversations, meetings
- Admin-only RLS on audit_logs, ai_decision_logs, api_keys

Full schema: `docs/DB_SCHEMA.md`

---

## Key API Endpoints

Base path: `/api/v1`

| Method | Path | Description |
|--------|------|-------------|
| POST | `/auth/login` | Email + password login |
| GET | `/auth/me` | Current user profile |
| WebSocket | `/ws/chat/{conversation_id}` | Streaming AI chat |
| POST | `/search` | Hybrid vector + BM25 search |
| POST | `/knowledge/documents` | Upload a document |
| GET | `/knowledge/documents` | List documents (with filters) |
| POST | `/meetings` | Upload a meeting recording |
| GET | `/meetings/{id}/summary` | Meeting summary + action items |
| GET | `/analytics/dashboard` | Usage and cost metrics |
| GET | `/audit/logs` | Audit log (admin only) |
| GET | `/health` | Health check |

Full API spec (50+ endpoints): `docs/API_SPEC.md`

---

## Deployment

### Docker (production build)

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

### AWS ECS Fargate

Full Terraform + CI/CD setup: `docs/DEPLOYMENT.md`

Architecture:
- ALB in front of ECS services (backend + frontend containers)
- ElastiCache Redis (managed)
- Supabase hosted (or RDS PostgreSQL + pgvector extension)
- S3 for file storage with presigned URLs
- CloudWatch for logs, X-Ray for tracing

---

## Cost Targets

| Operation | Target Cost |
|-----------|-------------|
| AI chat query | < $0.03 |
| Document page ingestion | < $0.01 |
| Meeting transcription | $0.005/min |
| Monthly (100 active users) | < $200 |

---

## References

- Product Requirements: `docs/PRD.md`
- Architecture: `docs/ARCHITECTURE.md`
- API Specification: `docs/API_SPEC.md`
- Database Schema: `docs/DB_SCHEMA.md`
- Deployment Guide: `docs/DEPLOYMENT.md`
- Course Context: `../COURSE-CONTEXT.md`
