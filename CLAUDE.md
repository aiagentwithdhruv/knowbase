# CLAUDE.md — KnowBase

> Last updated: 2026-03-22

You are the principal architect and senior software engineer for this repository.

## Project Identity

**Product Name:** KnowBase (Euron Course Project P8)
**GitHub:** `aiagentwithdhruv/knowbase`
**Subdomain:** knowbase.aiwithdhruv.com
**Type:** Enterprise-grade AI knowledge management SaaS platform
**MVP Goal:** Ship a functional web-based knowledge platform with document ingestion (PDF/DOCX/TXT), RAG-powered AI chat with citations, meeting upload with transcription + summaries, collections, admin panel, and audit logging.
**Full Vision:** 16-module enterprise knowledge copilot (chat, voice, meetings, integrations) that replaces scattered knowledge silos. See `docs/PRD.md`.
**Target Customers:** Enterprises, consulting firms, SaaS companies with 50+ employees.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14+, TypeScript, Tailwind CSS |
| Backend | Python 3.11+, FastAPI, Pydantic v2 |
| Database | Supabase (PostgreSQL + pgvector) |
| Cache/Queue | Redis |
| AI (LLM) | OpenAI API (GPT-4o for reasoning, Haiku for classification) |
| AI (Embeddings) | OpenAI text-embedding-3-small (1536 dims) |
| AI (STT) | Deepgram Nova-2 (meeting transcription) |
| AI Orchestration | LangGraph (multi-agent, typed state) — post-MVP |
| Auth | Supabase Auth + JWT, RBAC |
| Storage | AWS S3 (documents, recordings) |
| Deployment | Docker, AWS (ECS Fargate, ALB, S3) |

**Cost Targets:** AI query < $0.03 | Meeting transcription $0.005/min | Document ingestion $0.01/page

---

## MVP Scope — What to Build NOW

### INCLUDE in MVP (Phase 1)

1. **Auth & RBAC** — Login/signup, role-based access (admin, department_head, member, viewer), JWT via Supabase Auth
2. **Document Ingestion** — Upload (PDF, DOCX, TXT), async pipeline (parse > chunk > embed > store in pgvector), status tracking
3. **RAG Search** — Hybrid search (vector + BM25), source citations, chunk metadata filtering, relevance scoring
4. **AI Chat (WebSocket)** — Conversational AI, streamed responses, citation links, conversation history, follow-up understanding
5. **Meeting Intelligence** — Upload recordings (MP4/MP3), Deepgram transcription, AI summaries, action item extraction
6. **Collections** — Organize documents, collection-level access control, document counts
7. **Admin Panel** — AI config, collection management, user management, ingestion monitoring, cost tracking
8. **Analytics Dashboard** — Query counts, top documents, user activity, cost tracking, knowledge gaps
9. **Audit Logging** — Every query, access, and AI decision logged with full detail

### EXCLUDE from MVP (Post-launch — see docs/PRD.md for full 16 modules)

- Voice assistant (Deepgram STT + OpenAI TTS)
- SSO (SAML, Google Workspace, WorkOS)
- External integrations (Google Drive, Notion, Confluence, SharePoint, Slack)
- Calendar integration for meetings
- Live meeting transcription
- Speaker diarization
- PII detection and data masking
- OCR for scanned documents
- Auto-categorization
- White-label capability
- SDK / Developer documentation portal
- Mobile app

---

## Key Docs (Read Before Coding)

- `docs/PRD.md` — Product requirements (16 modules), user flows, milestones, pricing
- `docs/ARCHITECTURE.md` — Layers, data flow, AI pipeline, key decisions
- `docs/API_SPEC.md` — 12 API sections, endpoints, schemas, WebSocket protocol
- `docs/DB_SCHEMA.md` — 15+ tables, indexes, RLS policies, enums
- `docs/DEPLOYMENT.md` — Docker, AWS, CI/CD, monitoring

---

## Architecture Overview

```
Clients: Admin Panel (web) + Employee UI (web)
              |
         ALB / API Gateway
              |
    +---------+---------+---------+
    |                   |         |
Next.js App        FastAPI     Workers
(Admin +           Backend    (Ingestion,
 Employee)       (REST + WS)  Transcription,
    |                |         Summarization)
    |         Services Layer
    |         (Chat, RAG, Ingestion,
    |          Meeting, Collections,
    |          Analytics, Auth, Audit)
    |                |
    |         Repositories
    |                |
    +----> Supabase (PostgreSQL + pgvector)
                     |
           Redis (cache, queues)
                     |
           OpenAI + Deepgram + S3
```

**Two interfaces, one app:**
- **Admin routes** (`/admin/*`): Collection management, user management, AI config, analytics, audit logs, ingestion monitoring
- **Employee routes** (`/`): Chat, search, document browser, meeting summaries, conversation history
- Role-based access via middleware; shared component library

---

## LangGraph Agents (4) — Post-MVP

| Agent | Role | Model | Triggers |
|-------|------|-------|----------|
| Query Router | Classify query type (knowledge, meeting, off-topic, greeting) | Haiku | Every new chat message |
| Knowledge Agent | RAG search: documents, meeting transcripts, collections | GPT-4o | After query routing |
| Meeting Agent | Extract summaries, action items, decisions from transcripts | GPT-4o | After meeting transcription |
| Quality Agent | Evaluate response quality, detect hallucination, log confidence | Haiku | After every AI response |

**State:** `KnowledgeQueryState(TypedDict)` — query, user_id, organization_id, query_type, retrieved_chunks, response, citations, confidence, cost_usd, latency_ms, errors.

**Key Patterns:**
1. **Dual-LLM Cost Optimization** — Haiku for routing/classification, GPT-4o for reasoning
2. **Hybrid Search** — 0.6 vector + 0.4 BM25 for best retrieval quality
3. **Audit Every AI Decision** — Log model, tokens, cost, latency, chunks used, confidence
4. **Async Heavy Processing** — Ingestion, transcription, summarization via Redis queue workers

---

## Project Structure

### Backend (`/backend`)

```
backend/
  app/
    main.py                 # FastAPI app entry
    core/
      config.py             # Settings via env vars (pydantic-settings)
      security.py           # Auth, JWT validation, RBAC
      middleware.py          # CORS, logging, tenant context
      exceptions.py         # Centralized error handling
    routes/
      auth.py               # Login, signup, token refresh
      chat.py               # WebSocket chat, REST completions
      search.py             # Hybrid search endpoint
      knowledge.py          # Document upload, collections
      meetings.py           # Meeting upload, summaries, action items
      feedback.py           # AI feedback (thumbs up/down)
      admin.py              # User mgmt, AI config, API keys
      analytics.py          # Dashboard metrics, cost tracking
      audit.py              # Audit log queries, export
      health.py             # Health check endpoint
    services/
      chat_service.py       # Conversation management + LLM orchestration
      rag_service.py        # Embedding, retrieval, hybrid search, reranking
      ingestion_service.py  # Document parsing, chunking, embedding pipeline
      meeting_service.py    # Transcription, summarization, action items
      collection_service.py # Collection CRUD, access control
      analytics_service.py  # Metrics aggregation
      audit_service.py      # Audit logging
    repositories/
      user_repo.py
      document_repo.py
      chunk_repo.py
      collection_repo.py
      conversation_repo.py
      message_repo.py
      meeting_repo.py
      audit_repo.py
      feedback_repo.py
    schemas/                # Pydantic request/response schemas
      auth.py
      documents.py
      collections.py
      chat.py
      meetings.py
      analytics.py
      admin.py
    integrations/
      openai_client.py      # OpenAI API wrapper (LLM + embeddings)
      deepgram_client.py    # Deepgram API wrapper (STT)
      supabase_client.py    # Supabase client init
      redis_client.py       # Redis connection
      s3_client.py          # AWS S3 operations
    workers/
      main.py               # Worker entry point
      ingestion_worker.py   # Async document processing
      transcription_worker.py  # Meeting transcription
      summarization_worker.py  # Meeting summarization
    tests/
  requirements.txt
  Dockerfile
```

### Frontend (`/frontend`)

```
frontend/
  app/
    layout.tsx              # Root layout
    page.tsx                # Landing / redirect
    (auth)/
      login/page.tsx
      signup/page.tsx
    (employee)/
      chat/page.tsx         # AI chat interface
      chat/[id]/page.tsx    # Specific conversation
      search/page.tsx       # Search results page
      documents/page.tsx    # Document browser
      meetings/page.tsx     # Meeting list
      meetings/[id]/page.tsx # Meeting detail (summary, transcript, action items)
    (admin)/
      dashboard/page.tsx    # Analytics overview
      collections/page.tsx  # Collection management
      collections/[id]/page.tsx
      documents/page.tsx    # Document management (upload, status)
      users/page.tsx        # User management
      settings/page.tsx     # AI config, system settings
      audit/page.tsx        # Audit log viewer
  components/
    ui/                     # Design system primitives (Button, Card, Input, etc.)
    layout/                 # Sidebar, Header, Footer
    chat/                   # ChatWindow, MessageBubble, ChatInput, CitationCard
    search/                 # SearchBar, SearchResults, FilterPanel
    documents/              # DocumentUploader, DocumentList, DocumentCard
    meetings/               # MeetingCard, TranscriptViewer, ActionItemList, SummaryCard
    collections/            # CollectionCard, CollectionList
    analytics/              # MetricCard, ChartWidget, CostTracker
    admin/                  # UserTable, ConfigPanel, AuditLogTable
  hooks/
    useWebSocket.ts         # Chat WebSocket hook
    useAuth.ts              # Auth state
    useSearch.ts            # Search with debouncing
    useDocuments.ts         # Document data fetching
    useMeetings.ts          # Meeting data fetching
  lib/
    api.ts                  # API client (fetch wrapper)
    constants.ts
    utils.ts
  services/
    auth.ts
    chat.ts
    search.ts
    documents.ts
    meetings.ts
    analytics.ts
    admin.ts
  types/
    index.ts                # Shared TypeScript types
  public/
  tailwind.config.ts
  next.config.ts
  tsconfig.json
  package.json
  Dockerfile
```

---

## Design System — "Euron" (Strict)

All UI must follow this system. No deviations.

### Color Palette

| Token | Value | Usage |
|-------|-------|-------|
| `primary` | `#0A66C2` | Buttons, links, active states, brand accent |
| `primary-hover` | `#004182` | Hover/active on primary elements |
| `bg` | `#F3F6F8` | Page background |
| `surface` | `#FFFFFF` | Cards, panels, modals |
| `border` | `#E5E7EB` | Card borders, dividers, input borders |
| `text-primary` | `#111827` | Headings, body text |
| `text-muted` | `#6B7280` | Secondary text, captions, placeholders |
| `success` | `#057642` | Success states only |
| `warning` | `#B45309` | Warning states only |
| `error` | `#B91C1C` | Error states only |
| `input-border` | `#D1D5DB` | Default input borders |

Blue is the dominant color. All other colors used sparingly and functionally.

### Typography

- **Font:** Inter (import from Google Fonts)
- **Headings:** weight 600-700
- **Body:** weight 400-500

| Element | Size | Weight |
|---------|------|--------|
| Page title | 28-32px | 700 |
| Section header | 20-24px | 600 |
| Card title | 16-18px | 600 |
| Body text | 14-16px | 400 |
| Caption / meta | 12px | 400 |

### Cards

```css
background: #FFFFFF;
border: 1px solid #E5E7EB;
border-radius: 8px;
box-shadow: none;
```

### Buttons

**Primary:** `bg: #0A66C2, color: #FFF, border-radius: 999px (pill), font-weight: 600`
**Secondary:** `bg: transparent, border: 1px solid #0A66C2, color: #0A66C2, pill`
**Tertiary:** Text only, muted gray.

### Icons & Motion

- Outline/stroke-based only (Lucide React or Heroicons outline)
- Hover transitions: 100-150ms ease | No bounce, no flashy animations

### Tailwind Config

```js
colors: {
  brand: { DEFAULT: '#0A66C2', hover: '#004182' },
  surface: '#FFFFFF',
  bg: '#F3F6F8',
  border: '#E5E7EB',
  'input-border': '#D1D5DB',
  'text-primary': '#111827',
  'text-muted': '#6B7280',
  success: '#057642',
  warning: '#B45309',
  error: '#B91C1C',
}
```

---

## Database Schema (MVP subset)

| Table | Purpose |
|-------|---------|
| `organizations` | Multi-tenant org isolation |
| `users` | Admin, department_head, member, viewer identity |
| `collections` | Knowledge organization (departments, topics) |
| `documents` | Source docs for RAG (PDFs, URLs) |
| `document_chunks` | Chunked text + pgvector embeddings |
| `conversations` | Chat conversation threads |
| `messages` | Individual chat messages (user + AI) |
| `meetings` | Meeting recordings with transcripts and summaries |
| `action_items` | Extracted meeting action items |
| `audit_logs` | Action trail for compliance |
| `ai_decision_logs` | AI-specific audit (model, cost, confidence) |
| `ai_feedback` | User feedback on AI responses |
| `api_keys` | Developer API key management |
| `collection_permissions` | Fine-grained collection access control |
| `ingestion_jobs` | Async processing pipeline tracking |

Full schema with all 15+ tables: see `docs/DB_SCHEMA.md`.

**Conventions:** UUID PKs, timestamptz, organization_id + RLS, enums for status/roles/access.

---

## API Endpoints (MVP subset)

**Base:** `/api/v1`

| Area | Key Endpoints |
|------|--------------|
| Auth | `POST /auth/login`, `/auth/signup`, `/auth/refresh`, `GET /auth/me` |
| Chat | `WebSocket /ws/chat/{conversation_id}`, `POST /chat/completions` |
| Search | `POST /search` |
| Knowledge | `GET/POST /knowledge/documents`, `GET/POST /knowledge/collections` |
| Meetings | `GET/POST /meetings`, `GET /meetings/{id}/summary`, `GET /meetings/{id}/action-items` |
| Feedback | `POST /feedback` |
| Admin | `GET/PATCH /admin/config/ai`, `GET/POST /admin/users`, `GET/POST /admin/api-keys` |
| Analytics | `GET /analytics/dashboard`, `/analytics/search`, `/analytics/costs` |
| Audit | `GET /audit/logs`, `GET /audit/ai-decisions` |
| Health | `GET /health` |

Full API (12 sections, 50+ endpoints): see `docs/API_SPEC.md`.

---

## Key Flows (MVP)

### 1. Employee asks a question via chat
```
User opens chat → WebSocket /ws/chat/{conversation_id}
→ User sends message → chat_service saves message
→ rag_service: embed query → hybrid search (vector + BM25) → rerank top 5
→ LLM generates answer with citations → Streamed via WebSocket
→ Message + citations stored in DB → Audit logged
```

### 2. Admin uploads documents
```
Admin uploads PDF → File stored in S3
→ Async worker: parse (PyPDF2) → chunk (recursive, 1024 tokens, 200 overlap)
→ Embed chunks (OpenAI batch) → Store in pgvector
→ Document status: pending → processing → ready
→ Documents now searchable by employees with collection access
```

### 3. Meeting recording → searchable knowledge
```
Employee uploads MP4 → File stored in S3
→ Worker: transcribe (Deepgram) → summarize (GPT-4o)
→ Extract: key decisions, action items, topics
→ Chunk transcript + summary → embed → store in pgvector
→ Meeting searchable alongside documents
```

---

## Build Order

### Phase 1 — Foundation
1. Project scaffolding (backend + frontend)
2. Supabase setup + migrations (core tables)
3. Auth (login/signup/JWT/RBAC)
4. Health check endpoint
5. Basic layout shell (sidebar, header, routing)

### Phase 2 — Core Knowledge
6. Document upload + S3 storage
7. Ingestion pipeline (parse > chunk > embed > store)
8. RAG retrieval service (hybrid search)
9. Chat WebSocket + AI responses with citations
10. Conversation persistence

### Phase 3 — Meetings & Collections
11. Meeting upload + Deepgram transcription
12. AI meeting summaries + action items
13. Collections CRUD + access control
14. Search with collection filtering
15. Document browser UI

### Phase 4 — Admin & Analytics
16. Admin panel: AI config, user management
17. Analytics dashboard: queries, costs, adoption
18. Audit log viewer + export
19. Feedback system (thumbs up/down)
20. Docker setup + deployment config

---

## Coding Conventions

### Backend (Python/FastAPI)
- **Architecture:** Routes > Services > Repositories (clean layered)
- Routes are thin — validation + dependency injection only
- Business logic in services, DB access through repositories
- Pydantic v2 for all request/response schemas
- Async I/O for all external calls (OpenAI, Deepgram, Supabase, Redis, S3)
- Error response: `{"error": {"code": "...", "message": "...", "details": ...}}`
- Structured JSON logging with `request_id`, `user_id`, `organization_id`
- Never hardcode secrets

### Frontend (Next.js/TypeScript)
- App Router (Next.js 14+), TypeScript strict mode
- Small, reusable components; separate presentation from logic
- Handle loading, error, and empty states on every page
- WebSocket for live chat via `useWebSocket` hook
- Role-based routing middleware
- API calls through centralized `lib/api.ts`

### RAG System
- Separate ingestion, chunking, embedding, retrieval, answer generation
- Chunk metadata: source, page, section, title, organization_id, timestamps
- Hybrid search: 0.6 vector + 0.4 BM25
- Rerank after retrieval (top 10-20 → top 3-5)
- Always use `task_type` for embeddings (retrieval_document vs retrieval_query)
- Ground answers in retrieved context; handle no-context gracefully

### Security
- No secrets in code, Docker layers, or client bundles
- Validate all user input server-side
- RBAC enforced at API layer
- RLS enabled on all tenant-scoped tables
- Treat uploads, URLs, prompts as untrusted
- Prompt injection resistance in all AI inputs

### Testing
- Tests for all service methods and auth flows
- Mock external services (OpenAI, Deepgram, Supabase) in tests
- Cover ingestion pipeline, search relevance, access control

---

## Environment Variables

```env
# Supabase
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DATABASE_URL=

# OpenAI
OPENAI_API_KEY=

# Deepgram
DEEPGRAM_API_KEY=

# Redis
REDIS_URL=

# AWS S3
AWS_S3_BUCKET=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_REGION=

# App
APP_ENV=development
API_BASE_URL=http://localhost:8000
FRONTEND_URL=http://localhost:3000
JWT_SECRET=

# Sentry
SENTRY_DSN=
```

---

## Development Workflow

1. **Start backend:** `cd backend && uvicorn app.main:app --reload --port 8000`
2. **Start frontend:** `cd frontend && npm run dev`
3. **Start Redis:** `docker run -p 6379:6379 redis:alpine`
4. **Start worker:** `cd backend && python -m app.workers.main`
5. **Run migrations:** `supabase db push`
6. **Run tests:** `cd backend && pytest` / `cd frontend && npm test`

---

## Prompt Persistence Rule

Every prompt must be saved to `prompts/prompt-history.md`:
- Format: ISO 8601 timestamp + exact prompt text
- Append only, never delete existing entries
- Never save secrets/tokens

---

## References

- PRD (16 modules): `docs/PRD.md`
- Architecture: `docs/ARCHITECTURE.md`
- API Spec (12 sections): `docs/API_SPEC.md`
- DB Schema (15+ tables): `docs/DB_SCHEMA.md`
- Deployment: `docs/DEPLOYMENT.md`
