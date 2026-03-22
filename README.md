# KnowBase — Enterprise AI Knowledge Copilot

> Turn scattered documents, meetings, and tribal knowledge into an AI-powered brain your entire team can query.

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js-16+-000000?logo=next.js&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5+-3178C6?logo=typescript&logoColor=white)](https://typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-4169E1?logo=postgresql&logoColor=white)](https://github.com/pgvector/pgvector)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## The Problem

Enterprises lose **$31.5B annually** from knowledge workers unable to find information (IDC). Employees spend **1.8 hours/day** searching across SharePoint, Confluence, Google Drive, Slack, and email. Meeting decisions get lost. Tribal knowledge walks out the door.

**KnowBase fixes this.** Upload your docs and meetings — employees ask questions in natural language and get cited answers in seconds.

---

## Demo

```
Employee: "What is our refund policy for enterprise clients?"

KnowBase: Based on the Customer Policies document (v3, page 12):
          Enterprise clients receive a full refund within 30 days of
          purchase. After 30 days, a prorated refund applies...

          Sources:
          📄 Customer Policies v3 — Page 12, Section: Refund Policy
          📄 Enterprise Agreement Template — Page 8, Section: Terms
```

---

## Features

### Core
- **RAG-Powered Chat** — Hybrid search (vector + BM25) with streamed AI responses and inline source citations
- **Document Ingestion** — Upload PDF, DOCX, TXT → auto parse, chunk, embed into pgvector
- **Meeting Intelligence** — Upload recordings → Deepgram transcription → AI summaries with action items
- **Collections** — Organize knowledge by department/topic with granular access control

### Enterprise
- **Multi-Tenant** — Full data isolation via PostgreSQL RLS policies (organization_id scoping)
- **RBAC** — Admin, Department Head, Member, Viewer roles
- **Audit Trail** — Every search, access, and AI decision logged (model, tokens, cost, latency)
- **Analytics Dashboard** — Query volume, resolution rates, cost tracking, knowledge gaps

### AI Pipeline
- **Hybrid Search** — 60% vector similarity + 40% BM25 keyword matching → rerank top 5
- **Cost-Optimized** — GPT-4o for reasoning ($0.03/query), Haiku for classification ($0.001/query)
- **Batch Embeddings** — text-embedding-3-small at $0.02/1M tokens
- **Smart Chunking** — Recursive with 200-token overlap, metadata (page, section, source)

---

## Architecture

```
┌──────────────────────────────────────────────────┐
│  Next.js Frontend (Admin + Employee UI)          │
└──────────────────────┬───────────────────────────┘
                       │
              ┌────────┴────────┐
              │   FastAPI API   │
              │  (REST + WS)    │
              └────────┬────────┘
                       │
         ┌─────────────┼─────────────┐
         │             │             │
    ┌────┴────┐  ┌─────┴─────┐  ┌───┴────┐
    │Services │  │  Workers   │  │ Redis  │
    │ (RAG,   │  │(Ingestion, │  │(Cache, │
    │  Chat,  │  │ Transcribe,│  │ Queue) │
    │ Meeting)│  │ Summarize) │  │        │
    └────┬────┘  └─────┬─────┘  └────────┘
         │             │
    ┌────┴─────────────┴────┐
    │  Supabase (PostgreSQL │     ┌─────────┐
    │  + pgvector + RLS)    │────▶│  AWS S3  │
    └───────────────────────┘     └─────────┘
              │
    ┌─────────┴──────────┐
    │ OpenAI  │ Deepgram  │
    │(LLM+Emb)│  (STT)   │
    └─────────┴──────────┘
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 16, TypeScript, Tailwind CSS v4 |
| **Backend** | Python 3.11+, FastAPI, Pydantic v2 |
| **Database** | Supabase (PostgreSQL 15 + pgvector) |
| **Cache/Queue** | Redis 7 |
| **LLM** | OpenAI GPT-4o (reasoning) + Haiku (classification) |
| **Embeddings** | OpenAI text-embedding-3-small (1536 dims) |
| **Speech-to-Text** | Deepgram Nova-2 |
| **Storage** | AWS S3 |
| **Auth** | Supabase Auth + JWT + RBAC |
| **Deployment** | Docker, AWS ECS Fargate + ALB |

---

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 20+
- Docker & Docker Compose
- [Supabase CLI](https://supabase.com/docs/guides/cli) (for migrations)

### 1. Clone & Configure

```bash
git clone https://github.com/aiagentwithdhruv/knowbase.git
cd knowbase

# Backend env
cp backend/.env.example backend/.env
# Edit backend/.env with your API keys

# Frontend env
cp frontend/.env.local.example frontend/.env.local
```

**Required API keys:**

| Service | Get it from | Used for |
|---------|-------------|----------|
| Supabase | [supabase.com](https://supabase.com) | Database + Auth |
| OpenAI | [platform.openai.com](https://platform.openai.com) | Chat + Embeddings |
| Deepgram | [deepgram.com](https://deepgram.com) | Meeting transcription |
| AWS S3 | [aws.amazon.com](https://aws.amazon.com) | Document/recording storage |

### 2. Run Database Migrations

```bash
# Option A: Hosted Supabase
supabase link --project-ref <your-project-ref>
supabase db push

# Option B: Local Supabase
supabase start
supabase db push
```

### 3. Start Everything (Docker)

```bash
docker compose up
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:8000 |
| Swagger Docs | http://localhost:8000/docs |

### 4. Manual Start (Without Docker)

```bash
# Terminal 1 — Redis
docker run -p 6379:6379 redis:7-alpine

# Terminal 2 — Backend
cd backend && pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 3 — Workers (ingestion, transcription, summarization)
cd backend && python -m app.workers.main

# Terminal 4 — Frontend
cd frontend && npm install && npm run dev
```

### 5. Seed Demo Data (Optional)

```bash
psql $DATABASE_URL -f supabase/migrations/00012_seed.sql
```

Creates: Demo Corp org, 3 users (admin/member/viewer), 3 sample collections.

---

## Project Structure

```
knowbase/
├── backend/                    # Python FastAPI
│   ├── app/
│   │   ├── main.py             # App entry, CORS, middleware
│   │   ├── core/               # Config, security (JWT+RBAC), middleware
│   │   ├── routes/             # 10 route modules (auth, chat, search, knowledge, meetings, admin, ...)
│   │   ├── services/           # 8 business logic services (RAG, ingestion, chat, meetings, ...)
│   │   ├── repositories/       # 12 data access repos (all org_id scoped)
│   │   ├── schemas/            # 10 Pydantic v2 schema modules
│   │   ├── integrations/       # OpenAI, Deepgram, Supabase, Redis, S3 clients
│   │   └── workers/            # Background: ingestion, transcription, summarization
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/                   # Next.js 16 + TypeScript
│   ├── app/
│   │   ├── (auth)/             # Login, Signup
│   │   ├── (employee)/         # Chat, Search, Documents, Meetings
│   │   └── (admin)/admin/      # Dashboard, Collections, Users, Settings, Audit
│   ├── components/             # 30+ components (chat, search, documents, meetings, admin, UI)
│   ├── hooks/                  # useWebSocket, useAuth, useSearch, useDocuments, useMeetings
│   ├── services/               # 9 API service modules
│   ├── types/                  # Shared TypeScript types
│   └── Dockerfile
├── supabase/
│   └── migrations/             # 12 SQL migrations (tables, indexes, RLS, functions, seed)
├── docs/
│   ├── PRD.md                  # Product requirements (16 modules)
│   ├── ARCHITECTURE.md         # System architecture + data flows
│   ├── API_SPEC.md             # 50+ endpoints, WebSocket protocol
│   ├── DB_SCHEMA.md            # 15 tables, enums, RLS policies
│   └── DEPLOYMENT.md           # Docker, AWS ECS, CI/CD
├── docker-compose.yml          # Full local dev stack
└── CLAUDE.md                   # AI coding instructions
```

**By the numbers:** 192 files | 6,100+ lines Python | 7,200+ lines TypeScript | 1,700+ lines SQL

---

## Database

15 tables with full multi-tenant isolation:

| Group | Tables |
|-------|--------|
| **Core** | `organizations`, `users`, `collections` |
| **Knowledge** | `documents`, `document_chunks` (pgvector), `collection_permissions` |
| **Chat** | `conversations`, `messages` |
| **Meetings** | `meetings`, `action_items` |
| **Audit** | `audit_logs`, `ai_decision_logs`, `ai_feedback` |
| **Infra** | `api_keys`, `ingestion_jobs` |

**Key design:**
- HNSW vector index on `document_chunks.embedding` for sub-100ms similarity search
- GIN index on content for BM25 full-text search
- RLS policies on ALL tables (organization_id isolation)
- Denormalized counts via triggers (document_count, message_count)
- `match_documents()` SQL function for RAG retrieval

---

## API Reference

Base: `/api/v1` | Auth: JWT Bearer token | Format: JSON

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/auth/login` | Login (email + password) |
| `POST` | `/auth/signup` | Register new account |
| `GET` | `/auth/me` | Current user profile |
| `WS` | `/ws/chat/{conversation_id}` | **Streaming AI chat** (WebSocket) |
| `POST` | `/chat/completions` | Sync chat (REST fallback) |
| `POST` | `/search` | Hybrid vector + BM25 search |
| `POST` | `/knowledge/documents` | Upload document (multipart) |
| `GET` | `/knowledge/documents` | List documents |
| `POST` | `/knowledge/collections` | Create collection |
| `POST` | `/meetings` | Upload meeting recording |
| `GET` | `/meetings/{id}/summary` | AI summary + action items |
| `POST` | `/feedback` | Rate AI response (thumbs up/down) |
| `GET` | `/analytics/dashboard` | Usage + cost metrics |
| `GET` | `/audit/logs` | Audit trail (admin) |
| `GET` | `/health` | Health check |

**WebSocket Chat Protocol:**
```json
// Client → Server
{"type": "message", "content": "What is our refund policy?"}

// Server → Client (streamed)
{"type": "chunk", "content": "Based on ", "index": 0}
{"type": "chunk", "content": "the Customer Policies...", "index": 1}
{"type": "citations", "sources": [{"title": "Customer Policies v3", "page": 12}]}
{"type": "done", "message_id": "uuid", "tokens_used": 523}
```

Full spec (50+ endpoints): [`docs/API_SPEC.md`](docs/API_SPEC.md)

---

## RAG Pipeline

```
┌─────────────────────────────────────────────┐
│  INGESTION (async, per document)            │
│                                             │
│  Upload → S3 → Parse (PDF/DOCX/TXT)        │
│  → Chunk (1024 tokens, 200 overlap)         │
│  → Embed (OpenAI, batch 100)               │
│  → Store in pgvector                        │
└─────────────────────────────────────────────┘

┌─────────────────────────────────────────────┐
│  RETRIEVAL (real-time, per query)           │
│                                             │
│  Query → Embed → Vector search (top 10)     │
│  + BM25 keyword search (top 10)             │
│  → Merge (0.6 vector + 0.4 keyword)         │
│  → Rerank → Top 5 chunks                    │
│  → GPT-4o generates cited answer            │
│  → Stream via WebSocket                     │
└─────────────────────────────────────────────┘
```

---

## Cost Estimates

| Operation | Cost | Notes |
|-----------|------|-------|
| Chat query | ~$0.01-0.03 | Embedding + GPT-4o completion |
| Document ingestion | ~$0.01/page | Parsing + embedding |
| Meeting transcription | $0.0043/min | Deepgram Nova-2 |
| Monthly (50 users, Pro) | ~$165-350 | All infrastructure included |

---

## Deployment

### Docker (Production)

```bash
docker compose up -d
```

### AWS ECS Fargate

Full deployment guide with ALB, ElastiCache, S3, CloudWatch, GitHub Actions CI/CD:

[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)

---

## Documentation

| Document | Description |
|----------|-------------|
| [`docs/PRD.md`](docs/PRD.md) | Product requirements — 16 modules, user flows, pricing, milestones |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | System architecture, data flows, AI pipeline, cost analysis |
| [`docs/API_SPEC.md`](docs/API_SPEC.md) | 50+ endpoints, WebSocket protocol, rate limits |
| [`docs/DB_SCHEMA.md`](docs/DB_SCHEMA.md) | 15 tables, 12 enums, RLS policies, indexes |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Docker, AWS ECS, CI/CD, monitoring |

---

## Built With

This project was built as part of the **Zero-to-Production: AI Product Engineering** course by [Euron](https://euron.one). It demonstrates production-grade AI system design — from RAG pipelines and multi-tenant databases to real-time streaming and enterprise security.

**Course:** 8 production-grade AI products, each sellable as SaaS ($2K-$25K).

---

## Contributing

1. Fork the repo
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

## Author

**Dhruv** — AI Architect & Product Lead

- GitHub: [@aiagentwithdhruv](https://github.com/aiagentwithdhruv)
- LinkedIn: [AIwithDhruv](https://linkedin.com/in/aiwithdhruv)
- Portfolio: [aiwithdhruv.com](https://aiwithdhruv.com)
