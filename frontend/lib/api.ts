import { API_BASE_URL } from "./constants";
import type { APIError } from "@/types";

class KnowBaseAPIError extends Error {
  constructor(
    public code: string,
    message: string,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "KnowBaseAPIError";
  }
}

function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("kb_access_token");
}

function getAPIKey(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("kb_api_key");
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined>;
  skipAuth?: boolean;
}

async function request<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, params, skipAuth = false, ...fetchOptions } = options;

  // Build URL with query params
  const url = new URL(`${API_BASE_URL}${path}`);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) url.searchParams.set(key, String(value));
    });
  }

  // Build headers
  const headers: Record<string, string> = {
    ...(fetchOptions.headers as Record<string, string>),
  };

  if (!(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  if (!skipAuth) {
    const token = getAuthToken();
    const apiKey = getAPIKey();
    if (token) headers["Authorization"] = `Bearer ${token}`;
    else if (apiKey) headers["X-API-Key"] = apiKey;
  }

  const response = await fetch(url.toString(), {
    ...fetchOptions,
    headers,
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    let errorPayload: { error?: APIError } = {};
    try {
      errorPayload = await response.json();
    } catch {
      // ignore parse error
    }
    const err = errorPayload.error;
    throw new KnowBaseAPIError(
      err?.code || `HTTP_${response.status}`,
      err?.message || response.statusText,
      err?.details
    );
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "GET" }),

  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "POST", body }),

  patch: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "PATCH", body }),

  put: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "PUT", body }),

  delete: <T>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "DELETE" }),

  upload: <T>(path: string, formData: FormData, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "POST", body: formData }),
};

export { KnowBaseAPIError };

export function setAuthToken(token: string): void {
  localStorage.setItem("kb_access_token", token);
}

export function clearAuthToken(): void {
  localStorage.removeItem("kb_access_token");
  localStorage.removeItem("kb_refresh_token");
}

export function setRefreshToken(token: string): void {
  localStorage.setItem("kb_refresh_token", token);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem("kb_refresh_token");
}
