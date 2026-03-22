"use client";

import { useState, useEffect, useCallback } from "react";
import { meetingsService } from "@/services/meetings";
import type { Meeting, PaginatedResponse } from "@/types";

interface UseMeetingsReturn {
  meetings: Meeting[];
  total: number;
  isLoading: boolean;
  error: string | null;
  page: number;
  setPage: (p: number) => void;
  refresh: () => Promise<void>;
  uploadMeeting: (file: File, title: string, date?: string) => Promise<Meeting>;
  deleteMeeting: (id: string) => Promise<void>;
}

export function useMeetings(pageSize = 20): UseMeetingsReturn {
  const [data, setData] = useState<PaginatedResponse<Meeting> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const fetchMeetings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await meetingsService.list(page, pageSize);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load meetings");
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize]);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  const uploadMeeting = useCallback(
    async (file: File, title: string, date?: string): Promise<Meeting> => {
      const meeting = await meetingsService.upload(file, title, date);
      await fetchMeetings();
      return meeting;
    },
    [fetchMeetings]
  );

  const deleteMeeting = useCallback(
    async (id: string) => {
      await meetingsService.delete(id);
      await fetchMeetings();
    },
    [fetchMeetings]
  );

  return {
    meetings: data?.data ?? [],
    total: data?.total ?? 0,
    isLoading,
    error,
    page,
    setPage,
    refresh: fetchMeetings,
    uploadMeeting,
    deleteMeeting,
  };
}
