# Architecture: KnowBase — Enterprise AI Knowledge Copilot

## Purpose

This document describes the high-level architecture for KnowBase. It aligns with the tech stack (Next.js, FastAPI, Supabase, Redis, OpenAI, Deepgram, AWS) and the feature set in docs/PRD.md. Implementation must place components in the correct layers described here.

---

## High-Level View

```
+-----------------------------------------------------------------------------+
|  Clients: Admin Panel (web), Employee UI (web)                               |
+-----------------------------------------------------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------------+
|  API Gateway / Load Balancer (AWS ALB)                                       |
+-----------------------------------------------------------------------------+
                                    |
         +--------------------------+---------------------------+
         v                          v                           v
+-----------------+        +-----------------+         +-----------------+
|  Next.js App    |        |  FastAPI Backend |         |  Background      |
|  (Admin +       |        |  (REST + WS)    |         |  Workers         |
|   Employee UI)  |        |                 |         |  (Ingestion,     |
|                 |        |                 |         |   Transcription,  |
|                 |        |                 |         |   Summarization)  |
+--------+--------+        +--------+--------+         +--------+--------+
         |                          |                           |
         |                          v                           |
         |                 +-------------------------------+    |
         |                 |  Services Layer                |    |
         |                 |  (Chat, RAG, Ingestion,       |<---+
         |                 |   Meeting, Collections,       |
         |                 |   Analytics, Auth, Audit)     |
         |                 +-------------------------------+
         |                          |
         |                          v
         |                 +-------------------------------+
         |                 |  Repositories / Integrations   |
         |                 |  (Supabase, Redis, OpenAI,    |
         |                 |   Deepgram, S3)               |
         |                 +-------------------------------+
         |                          |
         v                          v
+-----------------+        +-------------------------------+
|  Supabase       |        |  External Services:           |
|  (PostgreSQL +  |        |  OpenAI (LLM + Embeddings)    |
|   pgvector +    |        |  Deepgram (STT)               |
|   Auth + RLS)   |        |  AWS S3 (Document Storage)    |
+-----------------+        |  Redis (Cache + Queues)       |
                           +-------------------------------+
```

---

## Component Roles

### Interfaces (Two)

- **Admin Panel (web):** Served by Next.js; internal admins and knowledge managers; AI config, collection management, user management, ingestion monitoring, analytics, audit logs. Routes under `/admin/*` with RBAC.
- **Employee UI (web):** Served by Next.js; all authenticated employees; chat interface, search, meeting summaries, document browser, conversation history. Same app as Admin, role-based access.

### Frontend — Web (Next.js + TypeScript)

- **Responsibilities:** Web UI for Admin and Employee interfaces: chat, search results with citations, document browser, meeting summaries, analytics dashboard, admin configuration.
- **Communication:** REST to FastAPI for CRUD and config; WebSocket for live chat and streaming AI responses; SSE for ingestion progress updates.
- **Layers:** `app/`, `components/`, `hooks/`, `lib/`, `services/`, `types/`.

### Backend (Python + FastAPI)

- **Responsibilities:** REST and WebSocket APIs; business logic in services; persistence via repositories; document ingestion pipeline; RAG retrieval; meeting transcription and summarization; chat orchestration; audit logging.
- **Layers:**
  - **Routes:** HTTP and WebSocket entrypoints; thin, validation and dependency injection only.
  - **Services:** Chat, RAG, Ingestion, Meeting, Collections, Analytics, Auth, Audit.
  - **Repositories:** Supabase (PostgreSQL) access; all DB access through this layer.
  - **Integrations:** OpenAI, Deepgram, S3; behind adapter interfaces.
  - **Workers:** Async tasks for document ingestion, transcription, summarization.
  - **Core:** Config, security, logging, middleware.

### Data Stores

- **Supabase (PostgreSQL + pgvector):** Source of truth for documents, chunks (with embeddings), collections, conversations, messages, meetings, users, organizations, audit logs. Migrations and RLS enforced.
- **Redis:** Cache (search results, user sessions, document metadata), rate limiting, async job queues (ingestion, transcription, summarization).
- **AWS S3:** Original document storage, meeting recordings, exported reports. Metadata in Supabase.

### External Services

- **OpenAI:** Chat completions (GPT-4o for reasoning), embeddings (text-embedding-3-small), classification (Haiku-equivalent via cost routing).
- **Deepgram:** Speech-to-text for meeting transcription (batch API) and voice queries (streaming API).
- **AWS:** S3 for storage, ECS for compute, ALB for load balancing, CloudWatch for monitoring.

---

## Key Flows

### Flow 1: Document Ingestion Pipeline

```
Admin uploads PDF via UI
        |
        v
POST /api/v1/knowledge/documents (file upload)
        |
        v
+---[FastAPI Route]---+
|  Validate file type |
|  Store in S3        |
|  Create DB record   |
|  (status: pending)  |
|  Queue ingestion    |
+---------------------+
        |
        v
+---[Ingestion Worker]---+
|  Download from S3      |
|  Parse document        |
|  (PyPDF2/python-docx)  |
|  Split into chunks     |
|  (recursive, 512-1024  |
|   tokens, 200 overlap) |
|  Generate embeddings   |
|  (OpenAI API, batch)   |
|  Store chunks +        |
|  embeddings in pgvector|
|  Update status: ready  |
+------------------------+
        |
        v
Document now searchable via RAG
```

### Flow 2: RAG Chat Query

```
Employee types question in chat UI
        |
        v
WebSocket /ws/chat/{conversation_id}
        |
        v
+---[Chat Service]---+
|  Save user message |
|  Call RAG Service   |
+--------------------+
        |
        v
+---[RAG Service]---+
|  1. Embed query   |
|     (OpenAI)      |
|  2. Vector search |
|     (pgvector,    |
|      top_k=10)    |
|  3. BM25 keyword  |
|     search        |
|  4. Merge results |
|     (0.6v + 0.4k) |
|  5. Rerank to     |
|     top 3-5       |
+-------------------+
        |
        v
+---[LLM Service]---+
|  Assemble context  |
|  (system prompt +  |
|   retrieved chunks |
|   + user query)    |
|  Call GPT-4o       |
|  Stream response   |
|  with citations    |
+--------------------+
        |
        v
+---[Audit Service]---+
|  Log: model, tokens,|
|  cost, latency,     |
|  chunks used,       |
|  confidence         |
+---------------------+
        |
        v
Streamed response via WebSocket with citation links
```

### Flow 3: Meeting Recording → Searchable Knowledge

```
Employee uploads meeting recording (MP4/MP3)
        |
        v
POST /api/v1/meetings (file upload)
        |
        v
+---[FastAPI Route]---+
|  Store recording    |
|  in S3              |
|  Create meeting     |
|  record (pending)   |
|  Queue transcription|
+---------------------+
        |
        v
+---[Transcription Worker]---+
|  Download from S3          |
|  Send to Deepgram          |
|  (batch API)               |
|  Store transcript          |
|  Update status:            |
|  transcribed               |
|  Queue summarization       |
+----------------------------+
        |
        v
+---[Summarization Worker]---+
|  Send transcript to GPT-4o |
|  Generate structured       |
|  summary:                  |
|  - Key decisions           |
|  - Action items            |
|  - Topics discussed        |
|  - Participants mentioned  |
|  Store summary             |
|  Chunk transcript +        |
|  summary for RAG           |
|  Embed and store in        |
|  pgvector                  |
|  Update status: ready      |
+----------------------------+
        |
        v
Meeting now searchable alongside documents
```

---

## AI/ML Pipeline Architecture

### Models and Costs

| Model | Provider | Use Case | Cost per Call | When Used |
|-------|----------|----------|---------------|-----------|
| GPT-4o | OpenAI | Chat reasoning, meeting summarization | $0.01-0.03 | Every chat query, every meeting summary |
| text-embedding-3-small | OpenAI | Document/query embedding | $0.02/1M tokens | Ingestion (batch), every search query |
| Haiku (Claude 3.5) | Anthropic | Classification, intent detection | $0.001 | Query routing, document categorization |
| Deepgram Nova-2 | Deepgram | Meeting transcription | $0.0043/min | Every meeting recording |
| OpenAI TTS-1 | OpenAI | Voice responses (v2) | $0.015/1K chars | Voice assistant queries |

### Cost Optimization Strategy

1. **Haiku for classification** — route queries that don't need RAG (greetings, off-topic) before expensive retrieval
2. **Cached embeddings** — never re-embed unchanged documents; cache query embeddings for repeated searches
3. **Batch embedding** — embed all chunks in batch during ingestion (not one-by-one)
4. **Context window management** — only send top 3-5 most relevant chunks to GPT-4o (not all 10-20 retrieved)
5. **Redis caching** — cache frequent query results with 5-minute TTL
6. **Streaming** — stream responses to reduce perceived latency without increasing cost

### Estimated Monthly Costs (Pro Tier — 50 users)

| Component | Estimate |
|-----------|----------|
| OpenAI (chat + embeddings) | $50-150/mo |
| Deepgram (transcription) | $20-50/mo |
| Supabase (database) | $25/mo |
| Redis (ElastiCache) | $15/mo |
| AWS S3 (storage) | $5-10/mo |
| AWS ECS (compute) | $50-100/mo |
| **Total** | **$165-350/mo** |

---

## Key Architectural Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Vector DB | pgvector (Supabase) | Co-located with relational data; no separate service to manage; sufficient for MVP scale (<1M chunks); upgrade to Pinecone if needed |
| Search strategy | Hybrid (vector + BM25) | Pure vector misses exact keyword matches (e.g., error codes, product names); hybrid catches both |
| Chunking | Recursive with overlap | Handles varied document structures; 200-token overlap prevents information loss at boundaries |
| Embedding model | text-embedding-3-small | Best cost/performance for text-only MVP ($0.02/1M tokens, 1536 dims); upgrade to Gemini Embedding 2 for multimodal v2 |
| Chat architecture | WebSocket streaming | Real-time UX; server-sent chunks reduce perceived latency; supports long responses gracefully |
| Meeting transcription | Deepgram batch API | Best accuracy for meetings; speaker diarization support (v2); $0.0043/min vs $0.006/min (Whisper API) |
| Task processing | Redis queue + workers | Simple, reliable; no Kafka/SQS overhead for MVP; upgrade path to SQS for scale |
| Multi-tenancy | RLS + organization_id | Supabase-native; row-level security enforced at database level; zero cross-tenant leakage |
| Auth | Supabase Auth + JWT | Free, built-in, integrates with RLS; upgrade to Auth0/WorkOS for SSO (v2) |
| File storage | AWS S3 | Durable, cheap, pre-signed URLs for secure access; lifecycle policies for retention |

---

## Infrastructure

### Local Development

```
docker-compose.yml:
  - FastAPI backend (port 8000)
  - Next.js frontend (port 3000)
  - Redis (port 6379)
  - PostgreSQL (Supabase local or direct) (port 5432)
```

### Production (AWS)

```
Route 53 (DNS)
    |
    v
ALB (TLS termination)
    |
    +--> ECS Fargate: Next.js (2 tasks, auto-scale)
    +--> ECS Fargate: FastAPI API (2 tasks, auto-scale)
    +--> ECS Fargate: Worker (1-2 tasks, auto-scale by queue depth)
    |
    +--> Supabase (external, managed PostgreSQL + pgvector + Auth)
    +--> ElastiCache (Redis, cache + queues)
    +--> S3 (documents, recordings, exports)
    +--> CloudWatch (logs, metrics, alarms)
    +--> Secrets Manager (API keys, credentials)
```

---

## Cross-Cutting Concerns

- **AuthN/AuthZ:** Supabase Auth or JWT; RBAC for admin, department_head, member, viewer, api; least privilege.
- **Observability:** Structured logging (request_id, user_id, organization_id), metrics (latency, AI usage, errors), dashboards and alerts.
- **Security:** No secrets in code; prompt injection resistance; audit logs; secure file uploads; RLS enforced.
- **Multi-tenancy:** Organization-based isolation in schema and RLS; tenant-scoped APIs, caches, and embeddings.

---

## References

- **PRD:** docs/PRD.md
- **API:** docs/API_SPEC.md
- **Data model:** docs/DB_SCHEMA.md
- **Deployment:** docs/DEPLOYMENT.md
