// ─── Enums ───────────────────────────────────────────────────────────────────

export type UserRole = "admin" | "department_head" | "member" | "viewer" | "api";

export type DocumentStatus = "pending" | "processing" | "ready" | "failed";

export type DocumentSourceType = "upload" | "url" | "google_drive" | "notion";

export type MeetingStatus = "pending" | "transcribing" | "summarizing" | "ready" | "failed";

export type ActionItemStatus = "open" | "in_progress" | "completed";

export type CollectionAccessType = "private" | "department" | "organization";

export type AuditEventType =
  | "document.uploaded"
  | "document.deleted"
  | "search.performed"
  | "chat.message_sent"
  | "meeting.uploaded"
  | "user.invited"
  | "user.role_changed"
  | "collection.created"
  | "collection.deleted"
  | "api_key.created"
  | "api_key.revoked"
  | "config.updated";

// ─── Core Entities ────────────────────────────────────────────────────────────

export interface Organization {
  id: string;
  name: string;
  slug: string;
  plan: "starter" | "pro" | "enterprise";
  created_at: string;
}

export interface User {
  id: string;
  email: string;
  display_name: string;
  role: UserRole;
  organization_id: string;
  organization?: Organization;
  avatar_url?: string;
  created_at: string;
  last_seen_at?: string;
  is_active: boolean;
}

export interface Collection {
  id: string;
  name: string;
  description?: string;
  organization_id: string;
  access_type: CollectionAccessType;
  document_count: number;
  created_by: string;
  created_at: string;
  updated_at: string;
  color?: string;
}

export interface Document {
  id: string;
  title: string;
  source_type: DocumentSourceType;
  status: DocumentStatus;
  collection_id: string;
  collection?: Collection;
  file_size_bytes?: number;
  mime_type?: string;
  chunk_count: number;
  page_count?: number;
  url?: string;
  metadata?: Record<string, string>;
  error_message?: string;
  created_at: string;
  updated_at: string;
  created_by?: string;
}

export interface DocumentChunk {
  id: string;
  document_id: string;
  content: string;
  chunk_index: number;
  page_number?: number;
  section?: string;
  token_count: number;
}

export interface Citation {
  document_id: string;
  document_title: string;
  collection_name?: string;
  chunk_id: string;
  content_snippet: string;
  page_number?: number;
  section?: string;
  relevance_score: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  tokens_used?: number;
  cost_usd?: number;
  latency_ms?: number;
  feedback?: "positive" | "negative";
  created_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  organization_id: string;
  user_id: string;
  message_count: number;
  last_message_at: string;
  created_at: string;
  last_message_preview?: string;
}

export interface Meeting {
  id: string;
  title: string;
  organization_id: string;
  uploaded_by: string;
  status: MeetingStatus;
  duration_seconds?: number;
  file_size_bytes?: number;
  transcript?: string;
  summary?: MeetingSummary;
  participants?: string[];
  meeting_date?: string;
  created_at: string;
  updated_at: string;
  error_message?: string;
}

export interface MeetingSummary {
  overview: string;
  key_decisions: string[];
  topics_discussed: string[];
  next_steps: string[];
}

export interface ActionItem {
  id: string;
  meeting_id: string;
  description: string;
  assignee?: string;
  due_date?: string;
  status: ActionItemStatus;
  created_at: string;
}

// ─── Search ───────────────────────────────────────────────────────────────────

export interface SearchResult {
  document_id: string;
  document_title: string;
  collection_id: string;
  collection_name?: string;
  content_snippet: string;
  relevance_score: number;
  page_number?: number;
  section?: string;
  source_type: DocumentSourceType;
  created_at: string;
}

export interface SearchFilters {
  collection_ids?: string[];
  source_types?: DocumentSourceType[];
  date_from?: string;
  date_to?: string;
  min_relevance?: number;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  query_embedding_tokens: number;
  search_latency_ms: number;
  query_id: string;
}

// ─── Admin / Analytics ────────────────────────────────────────────────────────

export interface AnalyticsDashboard {
  total_queries: number;
  queries_today: number;
  total_documents: number;
  total_meetings: number;
  active_users_today: number;
  total_cost_usd: number;
  avg_response_time_ms: number;
  top_queries: Array<{ query: string; count: number }>;
  knowledge_gaps: Array<{ query: string; count: number }>;
  documents_by_status: Record<DocumentStatus, number>;
  queries_over_time: Array<{ date: string; count: number }>;
  cost_over_time: Array<{ date: string; cost: number }>;
}

export interface AuditLog {
  id: string;
  event_type: AuditEventType;
  user_id: string;
  user_email?: string;
  organization_id: string;
  resource_type?: string;
  resource_id?: string;
  details?: Record<string, unknown>;
  ip_address?: string;
  created_at: string;
}

export interface AIConfig {
  reasoning_model: string;
  classification_model: string;
  embedding_model: string;
  temperature: number;
  max_tokens: number;
  system_prompt: string;
  max_chunks_per_query: number;
  similarity_threshold: number;
}

export interface APIKey {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  last_used_at?: string;
  expires_at?: string;
  created_at: string;
  is_active: boolean;
}

export interface IngestionJob {
  id: string;
  document_id: string;
  document_title: string;
  status: DocumentStatus;
  progress_pct: number;
  error_message?: string;
  created_at: string;
  completed_at?: string;
}

// ─── API Helpers ──────────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  page_size: number;
  next_cursor?: string;
}

export interface APIError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface APIResponse<T> {
  data: T;
  message: string;
}

// ─── WebSocket ────────────────────────────────────────────────────────────────

export type WSMessageType =
  | "message"
  | "stream_start"
  | "stream_chunk"
  | "stream_end"
  | "citation"
  | "error"
  | "ping";

export interface WSIncomingMessage {
  type: WSMessageType;
  conversation_id?: string;
  message_id?: string;
  content?: string;
  citations?: Citation[];
  error?: string;
  metadata?: {
    tokens_used?: number;
    cost_usd?: number;
    latency_ms?: number;
  };
}

export interface WSOutgoingMessage {
  type: "message" | "ping";
  content?: string;
  collection_ids?: string[];
}
