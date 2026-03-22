import { api } from "@/lib/api";
import type { APIResponse, Collection, PaginatedResponse } from "@/types";

export const collectionsService = {
  async list(): Promise<Collection[]> {
    const res = await api.get<PaginatedResponse<Collection>>("/knowledge/collections");
    return res.data;
  },

  async get(id: string): Promise<Collection> {
    const res = await api.get<APIResponse<Collection>>(`/knowledge/collections/${id}`);
    return res.data;
  },

  async create(data: {
    name: string;
    description?: string;
    access_type?: Collection["access_type"];
    color?: string;
  }): Promise<Collection> {
    const res = await api.post<APIResponse<Collection>>("/knowledge/collections", data);
    return res.data;
  },

  async update(
    id: string,
    data: Partial<{ name: string; description: string; access_type: Collection["access_type"]; color: string }>
  ): Promise<Collection> {
    const res = await api.patch<APIResponse<Collection>>(`/knowledge/collections/${id}`, data);
    return res.data;
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/knowledge/collections/${id}`);
  },
};
