"use client";

import { useState, useEffect, useCallback } from "react";
import { documentsService } from "@/services/documents";
import type { Document, PaginatedResponse } from "@/types";

interface UseDocumentsOptions {
  collectionId?: string;
  status?: string;
  pageSize?: number;
}

interface UseDocumentsReturn {
  documents: Document[];
  total: number;
  isLoading: boolean;
  error: string | null;
  page: number;
  setPage: (p: number) => void;
  refresh: () => Promise<void>;
  uploadDocument: (file: File, collectionId: string, title?: string) => Promise<Document>;
  deleteDocument: (id: string) => Promise<void>;
}

export function useDocuments(options: UseDocumentsOptions = {}): UseDocumentsReturn {
  const { collectionId, status, pageSize = 20 } = options;
  const [data, setData] = useState<PaginatedResponse<Document> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const fetchDocuments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await documentsService.list({
        collection_id: collectionId,
        status,
        page,
        page_size: pageSize,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load documents");
    } finally {
      setIsLoading(false);
    }
  }, [collectionId, status, page, pageSize]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const uploadDocument = useCallback(
    async (file: File, colId: string, title?: string): Promise<Document> => {
      const doc = await documentsService.upload(file, colId, title);
      await fetchDocuments();
      return doc;
    },
    [fetchDocuments]
  );

  const deleteDocument = useCallback(
    async (id: string) => {
      await documentsService.delete(id);
      await fetchDocuments();
    },
    [fetchDocuments]
  );

  return {
    documents: data?.data ?? [],
    total: data?.total ?? 0,
    isLoading,
    error,
    page,
    setPage,
    refresh: fetchDocuments,
    uploadDocument,
    deleteDocument,
  };
}
