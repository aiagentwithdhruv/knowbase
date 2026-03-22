import { api } from "@/lib/api";
import type { SearchFilters, SearchResponse } from "@/types";

export const searchService = {
  async search(query: string, filters?: SearchFilters, limit = 10): Promise<SearchResponse> {
    const res = await api.post<SearchResponse>("/search", {
      query,
      filters,
      limit,
    });
    return res;
  },
};
