export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1";

export const WS_BASE_URL =
  process.env.NEXT_PUBLIC_WS_BASE_URL || "ws://localhost:8000/ws";

export const APP_NAME = "KnowBase";
export const APP_TAGLINE = "Enterprise AI Knowledge Copilot";

export const SUPPORTED_FILE_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
];

export const SUPPORTED_FILE_EXTENSIONS = [".pdf", ".docx", ".txt"];

export const SUPPORTED_MEETING_TYPES = [
  "video/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/webm",
  "video/webm",
];

export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_MEETING_SIZE_BYTES = 500 * 1024 * 1024; // 500 MB

export const DEFAULT_PAGE_SIZE = 20;

export const ROLES = {
  admin: "Admin",
  department_head: "Department Head",
  member: "Member",
  viewer: "Viewer",
  api: "API",
} as const;

export const DOCUMENT_STATUS_LABELS = {
  pending: "Queued",
  processing: "Processing",
  ready: "Ready",
  failed: "Failed",
} as const;

export const MEETING_STATUS_LABELS = {
  pending: "Queued",
  transcribing: "Transcribing",
  summarizing: "Summarizing",
  ready: "Ready",
  failed: "Failed",
} as const;

export const COLLECTION_ACCESS_LABELS = {
  private: "Private",
  department: "Department",
  organization: "Organization",
} as const;

export const AI_MODELS = {
  reasoning: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo"],
  classification: ["gpt-4o-mini", "claude-haiku-3"],
  embedding: ["text-embedding-3-small", "text-embedding-3-large"],
};

export const QUERY_STALE_TIME = 30_000; // 30s
export const SEARCH_DEBOUNCE_MS = 300;

export const COLORS = {
  brand: "#0A66C2",
  brandHover: "#004182",
  surface: "#FFFFFF",
  bg: "#F3F6F8",
  border: "#E5E7EB",
  inputBorder: "#D1D5DB",
  textPrimary: "#111827",
  textMuted: "#6B7280",
  success: "#057642",
  warning: "#B45309",
  error: "#B91C1C",
} as const;
