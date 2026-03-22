"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { searchService } from "@/services/search";
import { SEARCH_DEBOUNCE_MS } from "@/lib/constants";
import type { SearchFilters, SearchResponse } from "@/types";

interface UseSearchReturn {
  query: string;
  setQuery: (q: string) => void;
  filters: SearchFilters;
  setFilters: (f: SearchFilters) => void;
  results: SearchResponse | null;
  isLoading: boolean;
  error: string | null;
  reset: () => void;
}

export function useSearch(): UseSearchReturn {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<SearchFilters>({});
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const performSearch = useCallback(
    async (q: string, f: SearchFilters) => {
      if (!q.trim()) {
        setResults(null);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const res = await searchService.search(q, f);
        setResults(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Search failed");
        setResults(null);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      performSearch(query, filters);
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, filters, performSearch]);

  const reset = useCallback(() => {
    setQuery("");
    setFilters({});
    setResults(null);
    setError(null);
  }, []);

  return { query, setQuery, filters, setFilters, results, isLoading, error, reset };
}
