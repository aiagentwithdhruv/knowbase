import { api } from "@/lib/api";
import type { APIResponse, Conversation, Message, PaginatedResponse } from "@/types";

export const chatService = {
  async listConversations(page = 1, pageSize = 20): Promise<PaginatedResponse<Conversation>> {
    const res = await api.get<PaginatedResponse<Conversation>>("/chat/conversations", {
      params: { page, page_size: pageSize },
    });
    return res;
  },

  async getConversation(id: string): Promise<Conversation> {
    const res = await api.get<APIResponse<Conversation>>(`/chat/conversations/${id}`);
    return res.data;
  },

  async createConversation(title?: string): Promise<Conversation> {
    const res = await api.post<APIResponse<Conversation>>("/chat/conversations", { title });
    return res.data;
  },

  async deleteConversation(id: string): Promise<void> {
    await api.delete(`/chat/conversations/${id}`);
  },

  async getMessages(conversationId: string): Promise<Message[]> {
    const res = await api.get<APIResponse<Message[]>>(
      `/chat/conversations/${conversationId}/messages`
    );
    return res.data;
  },

  async sendFeedback(messageId: string, feedback: "positive" | "negative"): Promise<void> {
    await api.post("/feedback", { message_id: messageId, feedback });
  },

  getWebSocketUrl(conversationId: string): string {
    const token = typeof window !== "undefined" ? localStorage.getItem("kb_access_token") : null;
    const wsBase =
      process.env.NEXT_PUBLIC_WS_BASE_URL || "ws://localhost:8000/ws";
    return `${wsBase}/chat/${conversationId}?token=${token || ""}`;
  },
};
