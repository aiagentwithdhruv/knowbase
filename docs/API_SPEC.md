# API Specification: KnowBase — Enterprise AI Knowledge Copilot

## Overview

This document defines the API surface for KnowBase. The backend is FastAPI (Python). **API consumers:** (1) **Admin Panel** — web (Next.js); (2) **Employee UI** — web (Next.js). Both use the same versioned APIs; admin-only endpoints are protected by RBAC. External integrations consume the Developer API subset. See docs/PRD.md for feature details.

---

## Base and Conventions

- **Base URL:** `https://<api-host>/api/v1` (or per environment).
- **Versioning:** URL path `/api/v1`; new breaking changes under `/api/v2`.
- **Auth:** JWT via Supabase Auth (`Authorization: Bearer <token>`) or API key (`X-API-Key: <key>`).
- **Responses:** JSON; consistent envelope:
  - Success: `{"data": {...}, "message": "ok"}`
  - List: `{"data": [...], "total": 100, "page": 1, "page_size": 20, "next_cursor": "..."}`
  - Error: `{"error": {"code": "RESOURCE_NOT_FOUND", "message": "Document not found", "details": {...}}}`
- **Status codes:** 200 OK, 201 Created, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 429 Too Many Requests, 500 Internal Server Error.
- **Rate limiting:** Per-user and per-tenant; 429 with `Retry-After` header when exceeded.
- **Pagination:** Cursor-based for large lists; `page` + `page_size` for admin views.

---

## 1. Auth API

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | `/auth/signup` | Register new user (email + password + org) | Public |
| POST | `/auth/login` | Login; returns JWT access + refresh tokens | Public |
| POST | `/auth/refresh` | Refresh JWT token | Refresh token |
| POST | `/auth/logout` | Invalidate session | JWT |
| GET | `/auth/me` | Get current user profile + role + org | JWT |
| PATCH | `/auth/me` | Update profile (display_name, avatar) | JWT |
| POST | `/auth/forgot-password` | Send password reset email | Public |
| POST | `/auth/reset-password` | Reset password with token | Public |

### Request/Response Examples

**POST `/auth/login`**
```json
// Request
{"email": "alice@company.com", "password": "..."}

// Response 200
{
  "data": {
    "access_token": "eyJ...",
    "refresh_token": "eyJ...",
    "user": {
      "id": "uuid",
      "email": "alice@company.com",
      "display_name": "Alice",
      "role": "member",
      "organization_id": "uuid"
    }
  }
}
```

---

## 2. Knowledge Base — Documents

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | `/knowledge/documents` | List documents (filters: collection_id, status, source_type; pagination) | JWT (member+) |
| GET | `/knowledge/documents/{id}` | Get document metadata, status, chunk count | JWT (member+) |
| POST | `/knowledge/documents` | Upload document (multipart/form-data); triggers async ingestion | JWT (admin) |
| POST | `/knowledge/documents/batch` | Upload multiple documents | JWT (admin) |
| DELETE | `/knowledge/documents/{id}` | Soft delete document and associated chunks | JWT (admin) |
| POST | `/knowledge/documents/{id}/reprocess` | Re-ingest document (re-chunk, re-embed) | JWT (admin) |
| GET | `/knowledge/documents/{id}/chunks` | List chunks for a document (paginated) | JWT (member+) |
| POST | `/knowledge/ingest-url` | Submit URL for scraping and ingestion | JWT (admin) |

### Upload Request

**POST `/knowledge/documents`** (multipart/form-data)
```
file: <binary>
collection_id: "uuid"
title: "Engineering Standards v3" (optional, defaults to filename)
metadata: {"author": "Alice", "department": "Engineering"} (optional JSON)
```

### Response
```json
{
  "data": {
    "id": "uuid",
    "title": "Engineering Standards v3",
    "source_type": "upload",
    "status": "pending",
    "collection_id": "uuid",
    "file_size_bytes": 245760,
    "mime_type": "application/pdf",
    "chunk_count": 0,
    "created_at": "2026-03-22T10:00:00Z"
  }
}
```

---

## 3. Knowledge Base — Collections

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | `/knowledge/collections` | List collections (with document counts) | JWT (member+) |
| GET | `/knowledge/collections/{id}` | Get collection details | JWT (member+) |
| POST | `/knowledge/collections` | Create collection | JWT (admin) |
| PATCH | `/knowledge/collections/{id}` | Update collection (name, description, access) | JWT (admin) |
| DELETE | `/knowledge/collections/{id}` | Delete collection (soft delete) | JWT (admin) |
| GET | `/knowledge/collections/{id}/documents` | List documents in collection | JWT (member+) |

### Create Collection

**POST `/knowledge/collections`**
```json
{
  "name": "Engineering Docs",
  "description": "Technical documentation and standards",
  "access_level": "department",
  "department_id": "uuid",
  "metadata": {"icon": "code", "color": "#0A66C2"}
}
```

---

## 4. Search API

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | `/search` | Semantic + keyword hybrid search across all accessible documents | JWT (member+) |
| POST | `/search/collections/{id}` | Search within specific collection | JWT (member+) |

### Search Request/Response

**POST `/search`**
```json
// Request
{
  "query": "What is our refund policy?",
  "collection_ids": ["uuid1", "uuid2"],  // optional, defaults to all accessible
  "top_k": 5,
  "filters": {
    "source_type": "upload",
    "created_after": "2026-01-01"
  }
}

// Response 200
{
  "data": {
    "results": [
      {
        "chunk_id": "uuid",
        "document_id": "uuid",
        "document_title": "Customer Policies v2",
        "collection_name": "Customer Support",
        "content": "Refunds are processed within 5-7 business days...",
        "page": 12,
        "section": "Refund Policy",
        "relevance_score": 0.94,
        "match_type": "hybrid"
      }
    ],
    "total_results": 5,
    "search_time_ms": 145
  }
}
```

---

## 5. Chat API

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| WebSocket | `/ws/chat/{conversation_id}` | Live chat; send message, receive streamed AI response with citations | JWT |
| POST | `/chat/completions` | Synchronous chat turn (REST fallback); returns full response | JWT (member+) |
| GET | `/chat/conversations` | List user's conversations (paginated) | JWT (member+) |
| GET | `/chat/conversations/{id}` | Get conversation with messages | JWT (member+) |
| POST | `/chat/conversations` | Create new conversation | JWT (member+) |
| DELETE | `/chat/conversations/{id}` | Delete conversation (soft delete) | JWT (member+) |
| GET | `/chat/conversations/{id}/messages` | List messages (paginated) | JWT (member+) |

### WebSocket Protocol

**Connect:** `wss://<host>/api/v1/ws/chat/{conversation_id}?token=<jwt>`

**Client → Server:**
```json
{"type": "message", "content": "What is our vacation policy?"}
{"type": "stop", "reason": "user_cancelled"}
```

**Server → Client:**
```json
{"type": "chunk", "content": "Based on ", "index": 0}
{"type": "chunk", "content": "the Employee Handbook...", "index": 1}
{"type": "citations", "sources": [
  {"document_id": "uuid", "title": "Employee Handbook", "page": 45, "section": "Vacation Policy"}
]}
{"type": "done", "message_id": "uuid", "tokens_used": 523, "latency_ms": 1240}
{"type": "error", "code": "RATE_LIMITED", "message": "Too many requests"}
```

### REST Completion

**POST `/chat/completions`**
```json
// Request
{
  "conversation_id": "uuid",
  "message": "What is our vacation policy?",
  "collection_ids": ["uuid"]  // optional scope
}

// Response 200
{
  "data": {
    "message_id": "uuid",
    "content": "According to the Employee Handbook, your vacation policy includes...",
    "citations": [
      {"document_id": "uuid", "title": "Employee Handbook", "page": 45, "section": "Vacation Policy"}
    ],
    "tokens_used": 523,
    "model": "gpt-4o",
    "latency_ms": 1240
  }
}
```

---

## 6. Meetings API

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | `/meetings` | List meetings (paginated, filterable by status, date) | JWT (member+) |
| GET | `/meetings/{id}` | Get meeting details (summary, action items, transcript) | JWT (member+) |
| POST | `/meetings` | Upload meeting recording (multipart/form-data) | JWT (member+) |
| DELETE | `/meetings/{id}` | Delete meeting (soft delete) | JWT (admin) |
| GET | `/meetings/{id}/transcript` | Get full transcript | JWT (member+) |
| GET | `/meetings/{id}/summary` | Get AI-generated summary | JWT (member+) |
| POST | `/meetings/{id}/reprocess` | Re-transcribe and re-summarize | JWT (admin) |
| GET | `/meetings/{id}/action-items` | List extracted action items | JWT (member+) |
| PATCH | `/meetings/{id}/action-items/{item_id}` | Update action item (status, assignee) | JWT (member+) |

### Upload Meeting

**POST `/meetings`** (multipart/form-data)
```
file: <binary> (MP4, MP3, WAV, WebM)
title: "Weekly Engineering Standup" (optional)
collection_id: "uuid" (optional, for organizing)
metadata: {"participants": ["Alice", "Bob"], "date": "2026-03-20"} (optional)
consent_acknowledged: true (required)
```

### Meeting Response
```json
{
  "data": {
    "id": "uuid",
    "title": "Weekly Engineering Standup",
    "status": "pending",
    "duration_seconds": null,
    "file_size_bytes": 52428800,
    "recording_url": "s3://...",
    "transcript": null,
    "summary": null,
    "action_items": [],
    "created_at": "2026-03-22T10:00:00Z"
  }
}
```

### Summary Response
```json
{
  "data": {
    "meeting_id": "uuid",
    "summary": "The team discussed the upcoming release timeline...",
    "key_decisions": [
      "Release date moved to April 5th",
      "Feature X will be cut from v1.0"
    ],
    "action_items": [
      {"text": "Update roadmap with new dates", "assignee": "Alice", "status": "pending"},
      {"text": "Write migration guide for Feature Y", "assignee": "Bob", "status": "pending"}
    ],
    "topics_discussed": ["Release timeline", "Feature prioritization", "Hiring update"],
    "duration_seconds": 1847,
    "model": "gpt-4o",
    "created_at": "2026-03-22T10:15:00Z"
  }
}
```

---

## 7. Voice API (v2)

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | `/voice/transcribe` | Submit audio; return transcript (Deepgram streaming) | JWT (member+) |
| POST | `/voice/synthesize` | Submit text; return audio URL (OpenAI TTS) | JWT (member+) |
| WebSocket | `/ws/voice/{conversation_id}` | Live voice chat (STT → RAG → TTS → stream) | JWT |

---

## 8. Feedback & Learning API

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | `/feedback` | Submit feedback on AI response (thumbs up/down, correction) | JWT (member+) |
| GET | `/feedback/metrics` | AI quality metrics (resolution rate, correction rate) | JWT (admin) |
| GET | `/feedback/knowledge-gaps` | Common queries with no results (knowledge gaps) | JWT (admin) |

### Submit Feedback

**POST `/feedback`**
```json
{
  "message_id": "uuid",
  "conversation_id": "uuid",
  "feedback_type": "thumbs_down",
  "correction_text": "The actual refund period is 14 days, not 7",
  "expected_source": "Customer Policies v3, page 15"
}
```

---

## 9. Admin API

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | `/admin/users` | List organization users (paginated) | JWT (admin) |
| POST | `/admin/users/invite` | Invite user by email | JWT (admin) |
| PATCH | `/admin/users/{id}` | Update user role, status | JWT (admin) |
| DELETE | `/admin/users/{id}` | Deactivate user (soft delete) | JWT (admin) |
| GET | `/admin/config/ai` | Get AI configuration (models, temperature, limits) | JWT (admin) |
| PATCH | `/admin/config/ai` | Update AI configuration | JWT (admin) |
| GET | `/admin/api-keys` | List API keys (masked) | JWT (admin) |
| POST | `/admin/api-keys` | Create API key (returns raw key once) | JWT (admin) |
| DELETE | `/admin/api-keys/{id}` | Revoke API key | JWT (admin) |
| GET | `/admin/ingestion/status` | Ingestion pipeline status (queue depth, processing, errors) | JWT (admin) |
| GET | `/admin/usage` | Token usage and cost analytics | JWT (admin) |

### AI Config Response
```json
{
  "data": {
    "chat_model": "gpt-4o",
    "classification_model": "claude-3-5-haiku-latest",
    "embedding_model": "text-embedding-3-small",
    "temperature": 0.3,
    "max_tokens": 2048,
    "system_prompt": "You are KnowBase, an enterprise knowledge assistant...",
    "chunk_size": 1024,
    "chunk_overlap": 200,
    "top_k": 10,
    "rerank_top": 5,
    "hybrid_weight_vector": 0.6,
    "hybrid_weight_keyword": 0.4,
    "rate_limit_per_user_hourly": 50
  }
}
```

---

## 10. Analytics API

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | `/analytics/dashboard` | Overview metrics (queries, users, documents, cost) | JWT (admin, dept_head) |
| GET | `/analytics/search` | Search analytics (top queries, zero-results, trends) | JWT (admin, dept_head) |
| GET | `/analytics/documents` | Document effectiveness (views, citations, search hits) | JWT (admin) |
| GET | `/analytics/users` | User adoption metrics (DAU, queries/user, departments) | JWT (admin) |
| GET | `/analytics/meetings` | Meeting analytics (processed, summaries, action items) | JWT (admin) |
| GET | `/analytics/costs` | Cost breakdown (tokens, models, daily/monthly) | JWT (admin) |

### Dashboard Response
```json
{
  "data": {
    "period": "2026-03-01/2026-03-22",
    "total_queries": 12450,
    "unique_users": 38,
    "queries_resolved": 10583,
    "resolution_rate": 0.85,
    "avg_response_time_ms": 2100,
    "total_documents": 1247,
    "total_meetings": 89,
    "total_cost_usd": 127.50,
    "cost_per_query_usd": 0.012,
    "top_queries": [
      {"query": "vacation policy", "count": 45},
      {"query": "expense reimbursement", "count": 38}
    ],
    "zero_result_queries": [
      {"query": "parental leave germany", "count": 12}
    ]
  }
}
```

---

## 11. Audit API

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | `/audit/logs` | List audit logs (filters: actor, action, resource, date range; paginated) | JWT (admin) |
| GET | `/audit/logs/export` | Export audit logs (CSV or JSON) | JWT (admin) |
| GET | `/audit/ai-decisions` | AI decision audit trail (model, tokens, cost, response) | JWT (admin) |

### Audit Log Entry
```json
{
  "id": "uuid",
  "actor_id": "uuid",
  "actor_email": "alice@company.com",
  "action": "search.query",
  "resource_type": "search",
  "resource_id": null,
  "details": {
    "query": "vacation policy",
    "results_count": 5,
    "top_document": "Employee Handbook",
    "response_time_ms": 1240
  },
  "ip": "192.168.1.100",
  "created_at": "2026-03-22T10:30:00Z"
}
```

---

## 12. Health & System

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | `/health` | System health check (DB, Redis, S3, OpenAI connectivity) | Public |
| GET | `/health/detailed` | Detailed health with component-level status | JWT (admin) |

### Health Response
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "components": {
    "database": "healthy",
    "redis": "healthy",
    "s3": "healthy",
    "openai": "healthy",
    "deepgram": "healthy"
  },
  "uptime_seconds": 86400
}
```

---

## Rate Limiting

| Tier | Limit | Scope |
|------|-------|-------|
| Chat queries | 50/hour per user | User |
| Document uploads | 100/hour per org | Organization |
| Search API | 200/hour per user | User |
| Meeting uploads | 20/hour per org | Organization |
| Admin APIs | 500/hour per user | User |
| Developer API | Based on plan | API key |

Rate limit headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.

---

## References

- **PRD:** docs/PRD.md
- **Architecture:** docs/ARCHITECTURE.md
- **DB schema:** docs/DB_SCHEMA.md
- **Deployment:** docs/DEPLOYMENT.md
