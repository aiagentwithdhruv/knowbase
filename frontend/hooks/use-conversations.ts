"use client";

import { useState, useEffect, useCallback } from "react";
import { chatService } from "@/services/chat";
import type { Conversation } from "@/types";

interface UseConversationsReturn {
  conversations: Conversation[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createConversation: (title?: string) => Promise<Conversation>;
  deleteConversation: (id: string) => Promise<void>;
}

export function useConversations(): UseConversationsReturn {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchConversations = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await chatService.listConversations();
      setConversations(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load conversations");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  const createConversation = useCallback(
    async (title?: string): Promise<Conversation> => {
      const conv = await chatService.createConversation(title);
      setConversations((prev) => [conv, ...prev]);
      return conv;
    },
    []
  );

  const deleteConversation = useCallback(async (id: string) => {
    await chatService.deleteConversation(id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
  }, []);

  return {
    conversations,
    isLoading,
    error,
    refresh: fetchConversations,
    createConversation,
    deleteConversation,
  };
}
