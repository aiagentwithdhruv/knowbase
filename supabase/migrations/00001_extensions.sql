-- =============================================================================
-- Migration: 00001_extensions.sql
-- Purpose:   Enable required PostgreSQL extensions for KnowBase
-- Idempotent: Yes (IF NOT EXISTS)
-- =============================================================================

-- UUID generation (gen_random_uuid() is available in PG 13+ but uuid-ossp provides uuid_generate_v4())
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- pgvector: vector similarity search for RAG embeddings (1536 dims, OpenAI text-embedding-3-small)
CREATE EXTENSION IF NOT EXISTS "vector";

-- pg_trgm: trigram-based similarity for BM25-like full-text search and LIKE/ILIKE acceleration
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
