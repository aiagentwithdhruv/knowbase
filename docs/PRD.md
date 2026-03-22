# Product Requirements Document — KnowBase

## Product Name
KnowBase — Enterprise-Grade AI Knowledge Copilot

## Problem
Enterprises lose **$31.5 billion annually** from knowledge workers unable to find information (IDC). Employees spend 1.8 hours/day searching for documents, asking colleagues, or re-creating knowledge that already exists. Meeting recordings go unwatched, tribal knowledge leaves with departing employees, and critical documents live in 5+ disconnected systems (SharePoint, Confluence, Google Drive, Notion, Slack).

**The real cost:**
- $15K-25K/year per employee wasted on information search
- 80% of meeting action items are lost within 48 hours
- New hire onboarding takes 3-6 months because knowledge is scattered
- Compliance risk from undocumented decisions and missing audit trails
- Enterprise knowledge silos create duplicated work across departments

**What KnowBase solves:** A single AI brain that ingests ALL company knowledge (documents, meetings, conversations) and lets employees query it via chat, voice, or structured search — with enterprise-grade access control, audit logging, and multi-tenant isolation.

## Core Users

| User | Role |
|------|------|
| Employee | Asks questions via chat or voice; searches company knowledge; reviews meeting summaries |
| Department Head | Manages team's knowledge collections; reviews usage analytics; configures access policies |
| Knowledge Admin | Uploads documents; manages ingestion pipelines; configures collections and sources; monitors quality |
| IT Admin | System configuration; SSO/RBAC setup; integration management; audit log review |
| Executive | Views organization-wide analytics; cost tracking; adoption metrics; ROI dashboards |

## Core Modules (16 Feature Areas)

### 1. Multi-Modal Document Ingestion
- Upload documents (PDF, DOCX, TXT, PPTX, XLSX, Markdown)
- URL/website scraping for external knowledge sources
- Automatic file type detection and parsing
- Batch upload with progress tracking
- Async processing pipeline (parse > chunk > embed > store)
- Document versioning (track changes across versions)
- Source sync rules (re-crawl URLs on schedule)
- OCR for scanned documents — **v2**
- **Status tracking:** pending > processing > ready > failed (with error details)

### 2. RAG Search & Retrieval
- Semantic vector search across all documents (pgvector)
- Hybrid search (0.6 vector + 0.4 BM25 keyword matching)
- Reranking pipeline (retrieve 10-20 candidates, rerank to top 3-5)
- Source citation in every response (document name, page, section)
- Chunk metadata filtering (by collection, date, department, author)
- Cross-collection search with relevance scoring
- Configurable chunking strategies (recursive with overlap)
- Chunk size: 512-1024 tokens with 200-token overlap
- Embedding model: OpenAI text-embedding-3-small (MVP), Gemini Embedding 2 (v2 for multimodal)
- Search quality metrics (RAGAS: faithfulness, relevancy, precision, recall)

### 3. AI Chat Interface
- Conversational AI with context-aware follow-up understanding
- Streamed responses via WebSocket
- Citation links in every answer (clickable to source)
- Conversation history with search
- Suggested follow-up questions
- "I don't know" handling when no relevant context found
- Conversation sharing (link to specific thread)
- Multi-turn context window management
- Prompt injection resistance

### 4. Voice Assistant
- Speech-to-text for voice queries (Deepgram API)
- Text-to-speech for AI responses (OpenAI TTS)
- Push-to-talk interface in web app
- Voice conversation history (transcribed and stored)
- Voice-specific UX (progress indicators, streaming audio)
- **v2:** Always-on voice mode, voice commands, Slack/Teams voice bot

### 5. Meeting Intelligence
- Meeting recording upload (MP4, MP3, WAV, WebM)
- Automatic transcription (Deepgram batch API)
- AI-generated meeting summaries (structured: decisions, action items, topics discussed)
- Action item extraction with assignee detection
- Meeting-to-knowledge pipeline (summary becomes searchable knowledge)
- Calendar integration for scheduled recording ingestion — **v2**
- Live meeting transcription — **v2**
- Consent management (recording acknowledgment)
- Speaker diarization — **v2**

### 6. Collections & Knowledge Organization
- Organize documents into collections (e.g., "Engineering Docs", "HR Policies", "Product Specs")
- Collection-level access control
- Tags and metadata on documents
- Auto-categorization based on content — **v2**
- Collection analytics (most searched, most useful)
- Cross-collection linking
- Collection templates (pre-configured for departments)

### 7. Access Control & RBAC
- Role-based access: admin, department_head, member, viewer, api
- Document-level permissions (who can see which documents)
- Collection-level permissions (department scoping)
- Organization hierarchy (org > department > team > user)
- API key management with scopes
- SSO integration (SAML, OAuth, Google Workspace) — **v2**
- Data residency labels per collection — **v2**

### 8. Audit & Compliance
- Every search query logged with results returned
- Every document access logged (who, when, what)
- AI decision audit trail (model, tokens, cost, latency, response)
- Export audit logs (CSV, JSON)
- Compliance dashboard (access patterns, sensitive document tracking)
- Data retention policies per collection
- PII detection in uploaded documents — **v2**

### 9. Analytics & Insights Dashboard
- Search analytics: most common queries, zero-result queries, top documents
- User adoption metrics: DAU, MAU, queries/user, coverage
- Document effectiveness: which docs resolve queries vs which are never found
- Cost tracking: tokens used, LLM cost per query, monthly spend
- Meeting intelligence: meetings processed, action items extracted, follow-up rate
- Department-level breakdowns
- ROI calculator (time saved vs subscription cost)

### 10. Integrations
- **MVP:** Document upload (local files), URL scraping
- **v1.1:** Google Drive sync, Notion import
- **v2:** Confluence, SharePoint, Slack message ingestion, GitHub wiki, Jira
- Webhook outbound (document.ingested, search.completed, meeting.summarized)
- API for external tool integration
- Zapier/n8n compatible webhook format

### 11. Admin Panel
- AI model configuration (model selection, temperature, max_tokens, system prompt)
- Ingestion pipeline monitoring (queue depth, processing status, error rate)
- Collection management (create, configure, permissions)
- User management (invite, roles, deactivate)
- System health monitoring (API latency, error rates, queue status)
- Cost monitoring (token usage by model, daily/monthly spend)
- Embedding model configuration

### 12. Multi-Tenant Architecture
- Organization-based data isolation
- Tenant-scoped RLS policies on all tables
- Tenant-specific AI configurations
- Per-tenant usage limits and billing
- White-label capability — **v2**

### 13. Real-Time Infrastructure
- WebSocket for live chat and streaming AI responses
- Server-Sent Events (SSE) for ingestion progress
- Async task processing (Redis queue for ingestion, summarization)
- Background workers for heavy processing
- Rate limiting per tenant and per user

### 14. Security
- End-to-end encryption for documents at rest (AES-256)
- TLS for all data in transit
- Prompt injection resistance (input sanitization, output validation)
- No PII in logs or error messages
- API key rotation and expiration
- Upload validation (file type, size limits, malware scan — **v2**)

### 15. Continuous Improvement
- User feedback on AI responses (thumbs up/down, correction)
- Search relevance tracking (did user find what they needed?)
- Auto-detect knowledge gaps (common queries with no results)
- KB effectiveness scoring per document
- Feedback-driven prompt tuning

### 16. Developer API
- REST API for all core features (search, ingest, collections)
- WebSocket API for chat
- API key authentication with rate limits
- Webhook subscriptions for events
- SDK — **v2**
- API documentation (OpenAPI/Swagger)

## MVP Scope

### INCLUDE in MVP (Phase 1)

1. **Auth & RBAC** — Login/signup, role-based access (admin, member, viewer), JWT via Supabase Auth
2. **Document Ingestion** — Upload (PDF, DOCX, TXT), async processing (parse > chunk > embed > store), status tracking
3. **RAG Search** — Hybrid search (vector + BM25), source citations, relevance scoring
4. **AI Chat** — Web chat interface, streamed responses via WebSocket, conversation history, citations
5. **Meeting Upload & Summarization** — Upload recordings, transcription, AI summaries, action items
6. **Collections** — Organize documents, collection-level access control
7. **Admin Panel** — AI config, collection management, user management, ingestion monitoring
8. **Basic Analytics** — Query counts, top documents, user activity, cost tracking
9. **Audit Logging** — Every query and access logged

### EXCLUDE from MVP (Post-launch)

- Voice assistant (Deepgram STT + TTS)
- SSO (SAML, Google Workspace)
- Calendar integration for meetings
- Live meeting transcription
- Speaker diarization
- External integrations (Google Drive, Notion, Confluence, SharePoint, Slack)
- PII detection and data masking
- OCR for scanned documents
- Auto-categorization
- White-label
- SDK
- Mobile app

## User Flows

### 1. Employee Searches for Knowledge
```
Employee opens KnowBase → Types question in chat
→ RAG pipeline: embed query → hybrid search (vector + BM25) → rerank
→ LLM generates answer with source citations
→ Employee clicks citation to view source document
→ If unsatisfied: thumbs down → logged for improvement
```

### 2. Admin Uploads Knowledge Base Documents
```
Admin logs in → Goes to Collections → Creates new collection (e.g., "Engineering Standards")
→ Uploads 50 PDF documents → Progress bar shows upload
→ Async pipeline: parse each → chunk → embed → store in pgvector
→ Status: pending → processing → ready (per document)
→ Failed documents show error details → Admin retries or fixes
→ Documents now searchable by all members with collection access
```

### 3. Meeting Recording → Searchable Knowledge
```
Employee uploads meeting recording (MP4)
→ Async: transcribe with Deepgram → AI generates summary
→ Summary includes: key decisions, action items (with assignees), topics discussed
→ Summary stored as searchable document in "Meetings" collection
→ Action items visible in dashboard → assignees notified
→ Future queries about meeting topics find this meeting automatically
```

### 4. Department Head Reviews Analytics
```
Dept Head opens Analytics → Sees team usage metrics
→ Top queries (what is the team searching for?)
→ Zero-result queries (knowledge gaps to fill)
→ Most useful documents (what's actually helping?)
→ Cost per department (token usage)
→ Downloads weekly report → Shares with leadership
```

### 5. IT Admin Configures System
```
IT Admin → Admin Panel → System Settings
→ Configures AI model (GPT-4o for reasoning, Haiku for classification)
→ Sets per-user rate limits (50 queries/hour)
→ Manages API keys for integrations
→ Reviews audit logs for compliance
→ Monitors system health (API latency, queue depth, error rates)
```

## Milestones

| Phase | What | Target |
|-------|------|--------|
| v0.1 | Auth + Document upload + Ingestion pipeline + Basic search | Week 2 |
| v0.2 | AI Chat (WebSocket) + RAG with citations + Collections | Week 4 |
| v0.3 | Meeting upload + Transcription + Summaries + Action items | Week 6 |
| v0.4 | Admin panel + Analytics dashboard + Audit logging | Week 8 |
| v0.5 | Voice assistant + Advanced search (filters, reranking) | Week 10 |
| v1.0 | Production deploy + Multi-tenant + First enterprise customer | Week 12 |

## Pricing

| Package | Price | Includes |
|---------|-------|----------|
| Starter | $500/mo | 10 users, 1,000 documents, 5K queries/mo, 10 meetings/mo, 1 collection |
| Pro | $2K/mo | 50 users, 10K documents, 50K queries/mo, 100 meetings/mo, unlimited collections, analytics |
| Enterprise | $5K+ setup + $3K/mo | Unlimited users, unlimited documents, unlimited queries, SSO, API access, custom integrations, SLA |

**Unit Economics:**
- AI-resolved query: $0.01-0.03 (embedding + LLM)
- Meeting transcription: $0.05-0.10 per minute (Deepgram)
- Document ingestion: $0.001-0.01 per page (parsing + embedding)

## Success Metrics

| Metric | Target |
|--------|--------|
| Query resolution rate (answer found) | > 85% |
| Average query response time | < 3 seconds |
| User adoption (DAU/MAU ratio) | > 40% |
| Meeting summary accuracy | > 90% user approval |
| Document ingestion success rate | > 99% |
| Cost per query | < $0.03 |
| Zero data leakage between tenants | 100% |
| System uptime | 99.9% |
| Time-to-value (first useful query after upload) | < 5 minutes |

---

## References

- **Architecture:** docs/ARCHITECTURE.md
- **API Spec:** docs/API_SPEC.md
- **DB Schema:** docs/DB_SCHEMA.md
- **Deployment:** docs/DEPLOYMENT.md
