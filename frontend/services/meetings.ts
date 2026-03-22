import { api } from "@/lib/api";
import type { APIResponse, ActionItem, Meeting, PaginatedResponse } from "@/types";

export const meetingsService = {
  async list(page = 1, pageSize = 20): Promise<PaginatedResponse<Meeting>> {
    return api.get<PaginatedResponse<Meeting>>("/meetings", {
      params: { page, page_size: pageSize },
    });
  },

  async get(id: string): Promise<Meeting> {
    const res = await api.get<APIResponse<Meeting>>(`/meetings/${id}`);
    return res.data;
  },

  async upload(
    file: File,
    title: string,
    meetingDate?: string,
    participants?: string[]
  ): Promise<Meeting> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", title);
    if (meetingDate) formData.append("meeting_date", meetingDate);
    if (participants) formData.append("participants", JSON.stringify(participants));

    const res = await api.upload<APIResponse<Meeting>>("/meetings", formData);
    return res.data;
  },

  async getSummary(id: string): Promise<Meeting["summary"]> {
    const res = await api.get<APIResponse<Meeting["summary"]>>(`/meetings/${id}/summary`);
    return res.data;
  },

  async getActionItems(id: string): Promise<ActionItem[]> {
    const res = await api.get<APIResponse<ActionItem[]>>(`/meetings/${id}/action-items`);
    return res.data;
  },

  async updateActionItem(
    meetingId: string,
    actionItemId: string,
    status: ActionItem["status"]
  ): Promise<ActionItem> {
    const res = await api.patch<APIResponse<ActionItem>>(
      `/meetings/${meetingId}/action-items/${actionItemId}`,
      { status }
    );
    return res.data;
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/meetings/${id}`);
  },
};
