import { api } from "@/lib/api";
import type { AIConfig, APIKey, APIResponse, PaginatedResponse, User } from "@/types";

export const adminService = {
  // Users
  async listUsers(page = 1, pageSize = 20): Promise<PaginatedResponse<User>> {
    return api.get<PaginatedResponse<User>>("/admin/users", {
      params: { page, page_size: pageSize },
    });
  },

  async inviteUser(data: {
    email: string;
    role: User["role"];
    display_name?: string;
  }): Promise<User> {
    const res = await api.post<APIResponse<User>>("/admin/users", data);
    return res.data;
  },

  async updateUserRole(userId: string, role: User["role"]): Promise<User> {
    const res = await api.patch<APIResponse<User>>(`/admin/users/${userId}`, { role });
    return res.data;
  },

  async deactivateUser(userId: string): Promise<void> {
    await api.patch(`/admin/users/${userId}`, { is_active: false });
  },

  // AI Config
  async getAIConfig(): Promise<AIConfig> {
    const res = await api.get<APIResponse<AIConfig>>("/admin/config/ai");
    return res.data;
  },

  async updateAIConfig(data: Partial<AIConfig>): Promise<AIConfig> {
    const res = await api.patch<APIResponse<AIConfig>>("/admin/config/ai", data);
    return res.data;
  },

  // API Keys
  async listAPIKeys(): Promise<APIKey[]> {
    const res = await api.get<APIResponse<APIKey[]>>("/admin/api-keys");
    return res.data;
  },

  async createAPIKey(data: { name: string; scopes: string[]; expires_at?: string }): Promise<
    APIKey & { key: string }
  > {
    const res = await api.post<APIResponse<APIKey & { key: string }>>("/admin/api-keys", data);
    return res.data;
  },

  async revokeAPIKey(id: string): Promise<void> {
    await api.delete(`/admin/api-keys/${id}`);
  },
};
