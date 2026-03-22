import { api } from "@/lib/api";
import type { APIResponse, Document, PaginatedResponse } from "@/types";

export const documentsService = {
  async list(params?: {
    collection_id?: string;
    status?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<Document>> {
    return api.get<PaginatedResponse<Document>>("/knowledge/documents", { params });
  },

  async get(id: string): Promise<Document> {
    const res = await api.get<APIResponse<Document>>(`/knowledge/documents/${id}`);
    return res.data;
  },

  async upload(
    file: File,
    collectionId: string,
    title?: string,
    metadata?: Record<string, string>
  ): Promise<Document> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("collection_id", collectionId);
    if (title) formData.append("title", title);
    if (metadata) formData.append("metadata", JSON.stringify(metadata));

    const res = await api.upload<APIResponse<Document>>("/knowledge/documents", formData);
    return res.data;
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/knowledge/documents/${id}`);
  },

  async reprocess(id: string): Promise<void> {
    await api.post(`/knowledge/documents/${id}/reprocess`);
  },

  async ingestUrl(url: string, collectionId: string, title?: string): Promise<Document> {
    const res = await api.post<APIResponse<Document>>("/knowledge/ingest-url", {
      url,
      collection_id: collectionId,
      title,
    });
    return res.data;
  },
};
