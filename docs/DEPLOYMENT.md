# Deployment: KnowBase — Enterprise AI Knowledge Copilot

## Overview

Deployment targets **AWS** for compute, storage, networking, and supporting services. The application uses **Supabase** (hosted PostgreSQL + pgvector + Auth) as the primary database and **OpenAI/Deepgram** as external AI services; credentials and configuration are provided via environment variables and secret managers.

---

## Tech Stack Recap

| Component | Choice |
|-----------|--------|
| **Web app** | Next.js (Node.js); **Admin Panel** + **Employee UI**; container on ECS or static on Amplify |
| Backend | Python FastAPI; containerized |
| Database | Supabase (PostgreSQL + pgvector) — external; connection string via env |
| Cache / Queue | Redis — ElastiCache or self-managed |
| AI (LLM) | OpenAI API (GPT-4o, text-embedding-3-small) — key via secrets |
| AI (STT) | Deepgram API — key via secrets |
| Object storage | AWS S3 (documents, recordings, exports) |
| Secrets | AWS Secrets Manager or Parameter Store |
| Observability | CloudWatch Logs/Metrics; Sentry for error tracking |

---

## AWS Architecture (Logical)

### Compute

- **Web app (Next.js):** Serves Admin Panel and Employee UI (same app, role-based). Option A: AWS Amplify Hosting for static/serverless Next.js. Option B: ECS Fargate container behind ALB.
- **Backend (FastAPI):** Containerized on ECS Fargate; 2+ tasks with auto-scaling. Handles REST API, WebSocket for chat, and SSE for progress updates.
- **Workers:** Separate ECS tasks for async processing (document ingestion, meeting transcription, summarization). Scale by queue depth. Consume from Redis queue.

### Networking

- **VPC:** Private subnets for backend, workers, Redis. Public subnets for ALB.
- **ALB:** Terminate TLS; route `/api/*` → FastAPI, `/ws/*` → FastAPI (WebSocket), `/` → Next.js.
- **WebSocket:** ALB supports WebSocket; ensure idle timeout configured for long-lived chat connections.
- **Outbound:** Backend and workers need outbound to OpenAI, Deepgram, Supabase, S3.

### Data and Caching

- **Supabase:** Hosted; connection string (with pooler) in secrets. PostgreSQL + pgvector for all relational data and vector search.
- **Redis:** Amazon ElastiCache (Redis) in VPC; used for cache (search results, session), rate limiting, and job queues.
- **S3:** Buckets for document uploads, meeting recordings, exported reports. IAM roles for app access. Lifecycle policies for cost management.

### Secrets and Config

- **Secrets Manager:** Store Supabase URL/key, OpenAI API key, Deepgram API key, JWT secret, integration credentials. Rotate per policy.
- **Environment:** Per-environment config (dev/staging/prod): API base URL, feature flags, log level, rate limits.

### DNS and TLS

- **Route 53:** Point `knowbase.aiwithdhruv.com` to ALB.
- **ACM:** TLS certificates for ALB; HTTPS only in production.

---

## Docker Setup

### Backend Dockerfile

```dockerfile
# Multi-stage build for FastAPI backend
FROM python:3.11-slim as builder

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --user -r requirements.txt

FROM python:3.11-slim
WORKDIR /app
COPY --from=builder /root/.local /root/.local
COPY . .
ENV PATH=/root/.local/bin:$PATH

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4"]
```

### Frontend Dockerfile

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

EXPOSE 3000
CMD ["node", "server.js"]
```

### docker-compose.yml (Local Development)

```yaml
version: '3.8'

services:
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - "8000:8000"
    env_file:
      - ./backend/.env
    depends_on:
      - redis
    volumes:
      - ./backend:/app
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    env_file:
      - ./frontend/.env.local
    depends_on:
      - backend
    volumes:
      - ./frontend:/app
      - /app/node_modules
    command: npm run dev

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

  worker:
    build:
      context: ./backend
      dockerfile: Dockerfile
    env_file:
      - ./backend/.env
    depends_on:
      - redis
    volumes:
      - ./backend:/app
    command: python -m app.workers.main

volumes:
  redis_data:
```

---

## Environment Variables

### Backend (.env)

```env
# Supabase
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
DATABASE_URL=postgresql://user:pass@db.xxx.supabase.co:5432/postgres

# OpenAI
OPENAI_API_KEY=sk-...

# Deepgram
DEEPGRAM_API_KEY=...

# Redis
REDIS_URL=redis://localhost:6379

# AWS S3
AWS_S3_BUCKET=knowbase-documents
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=ap-south-1

# App
APP_ENV=development
API_BASE_URL=http://localhost:8000
FRONTEND_URL=http://localhost:3000
JWT_SECRET=your-secret-key
LOG_LEVEL=INFO

# Rate Limits
RATE_LIMIT_QUERIES_PER_HOUR=50
RATE_LIMIT_UPLOADS_PER_HOUR=100

# AI Config
CHAT_MODEL=gpt-4o
EMBEDDING_MODEL=text-embedding-3-small
EMBEDDING_DIMENSIONS=1536
CHUNK_SIZE=1024
CHUNK_OVERLAP=200

# Sentry
SENTRY_DSN=https://...
```

### Frontend (.env.local)

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
NEXT_PUBLIC_WS_URL=ws://localhost:8000/api/v1
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
NEXT_PUBLIC_APP_NAME=KnowBase
```

---

## CI/CD Pipeline (GitHub Actions)

```yaml
name: CI/CD

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  lint-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Setup Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.11'
      - name: Install deps
        run: cd backend && pip install -r requirements.txt -r requirements-dev.txt
      - name: Lint
        run: cd backend && ruff check . && ruff format --check .
      - name: Test
        run: cd backend && pytest --cov=app tests/
      - name: Frontend lint
        run: cd frontend && npm ci && npm run lint
      - name: Frontend build
        run: cd frontend && npm run build

  build-push:
    needs: lint-test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Configure AWS
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ap-south-1
      - name: Login to ECR
        run: aws ecr get-login-password | docker login --username AWS --password-stdin ${{ secrets.ECR_REGISTRY }}
      - name: Build and push backend
        run: |
          docker build -t knowbase-backend ./backend
          docker tag knowbase-backend:latest ${{ secrets.ECR_REGISTRY }}/knowbase-backend:${{ github.sha }}
          docker push ${{ secrets.ECR_REGISTRY }}/knowbase-backend:${{ github.sha }}
      - name: Build and push frontend
        run: |
          docker build -t knowbase-frontend ./frontend
          docker tag knowbase-frontend:latest ${{ secrets.ECR_REGISTRY }}/knowbase-frontend:${{ github.sha }}
          docker push ${{ secrets.ECR_REGISTRY }}/knowbase-frontend:${{ github.sha }}

  deploy:
    needs: build-push
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to ECS
        run: |
          aws ecs update-service --cluster knowbase --service knowbase-api --force-new-deployment
          aws ecs update-service --cluster knowbase --service knowbase-frontend --force-new-deployment
          aws ecs update-service --cluster knowbase --service knowbase-worker --force-new-deployment
```

---

## Monitoring and Health Checks

### Health Endpoints

- `GET /health` — Returns service status (DB, Redis, S3, OpenAI connectivity). Used by ALB target group health check.
- `GET /health/detailed` — Component-level status with latency metrics (admin only).

### CloudWatch Alarms

| Alarm | Threshold | Action |
|-------|-----------|--------|
| API error rate | > 5% for 5 min | SNS → Slack/email |
| API latency p95 | > 5s for 5 min | SNS → Slack/email |
| Worker queue depth | > 100 for 10 min | Auto-scale workers |
| Redis memory | > 80% | SNS → ops team |
| ECS task unhealthy | Any task failing | Auto-restart |

### Sentry Integration

- Error tracking for both backend (Python) and frontend (Next.js)
- Performance monitoring for API endpoints
- AI-specific: track LLM errors, timeout rates, token overflows

### Logging

- Structured JSON logs with `request_id`, `user_id`, `organization_id`
- Log levels: DEBUG (dev), INFO (staging), WARNING (prod)
- CloudWatch Log Groups: `/knowbase/api`, `/knowbase/frontend`, `/knowbase/worker`

---

## Environments

| Environment | Scale | Database | Notes |
|-------------|-------|----------|-------|
| **Dev** | 1 task each | Supabase free tier | Local Docker or single ECS |
| **Staging** | 2 tasks each | Supabase Pro | Mirrors production topology |
| **Production** | 2+ tasks, auto-scale | Supabase Pro | Multi-AZ, full monitoring |

---

## Security and Compliance

- **IAM:** Least-privilege roles for ECS tasks; no long-term keys in code.
- **Network:** Security groups restrict Redis and backend to VPC only; ALB is public-facing.
- **Secrets:** No secrets in code or Docker layers; use Secrets Manager.
- **Data:** Encrypt S3 at rest (AES-256); TLS for all transit; RLS for tenant isolation.
- **Audit:** All access logged; exportable for compliance review.

---

## References

- **PRD:** docs/PRD.md
- **Architecture:** docs/ARCHITECTURE.md
- **API:** docs/API_SPEC.md
- **DB schema:** docs/DB_SCHEMA.md
