import { api } from "@/lib/api";
import type { AuditLog, PaginatedResponse } from "@/types";

export const auditService = {
  async getLogs(params?: {
    event_type?: string;
    user_id?: string;
    resource_type?: string;
    date_from?: string;
    date_to?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<AuditLog>> {
    return api.get<PaginatedResponse<AuditLog>>("/audit/logs", { params });
  },

  async exportLogs(format: "csv" | "json" = "csv"): Promise<Blob> {
    const token = typeof window !== "undefined" ? localStorage.getItem("kb_access_token") : null;
    const { API_BASE_URL } = await import("@/lib/constants");
    const response = await fetch(`${API_BASE_URL}/audit/logs/export?format=${format}`, {
      headers: { Authorization: `Bearer ${token || ""}` },
    });
    return response.blob();
  },
};
