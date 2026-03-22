"use client";

import { useEffect, useState } from "react";
import { Search, Zap } from "lucide-react";
import { SearchBar } from "@/components/search/search-bar";
import { ResultCard } from "@/components/search/result-card";
import { SearchFilter } from "@/components/search/search-filter";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { useSearch } from "@/hooks/use-search";
import { collectionsService } from "@/services/collections";
import type { Collection } from "@/types";

export default function SearchPage() {
  const { query, setQuery, filters, setFilters, results, isLoading, error } =
    useSearch();
  const [collections, setCollections] = useState<Collection[]>([]);

  useEffect(() => {
    collectionsService.list().then(setCollections).catch(() => {});
  }, []);

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="px-8 py-6 bg-white border-b border-[#E5E7EB]">
        <PageHeader
          title="Search Knowledge Base"
          description="Search across all company documents, meeting summaries, and knowledge collections"
        />
        <div className="flex gap-3">
          <SearchBar
            value={query}
            onChange={setQuery}
            isLoading={isLoading}
            autoFocus
            className="flex-1"
          />
          <SearchFilter
            filters={filters}
            collections={collections}
            onChange={setFilters}
          />
        </div>
      </div>

      <div className="flex-1 px-8 py-6">
        {/* Results meta */}
        {results && query && (
          <div className="flex items-center gap-2 mb-4">
            <p className="text-sm text-[#6B7280]">
              <span className="font-semibold text-[#111827]">{results.total}</span>{" "}
              results for &quot;{query}&quot;
            </p>
            <span className="text-xs text-[#9CA3AF]">
              · {results.search_latency_ms}ms
            </span>
          </div>
        )}

        {/* States */}
        {error ? (
          <div className="text-center py-12">
            <p className="text-sm text-[#B91C1C]">{error}</p>
          </div>
        ) : isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="bg-white border border-[#E5E7EB] rounded-lg p-4"
              >
                <Skeleton className="h-4 w-1/3 mb-2" />
                <Skeleton className="h-3 w-full mb-1" />
                <Skeleton className="h-3 w-5/6" />
              </div>
            ))}
          </div>
        ) : !query ? (
          <EmptyState
            icon={<Search className="w-6 h-6" />}
            title="Search your knowledge base"
            description="Type a question or keyword to find relevant documents, meeting notes, and knowledge instantly."
          />
        ) : results?.results.length === 0 ? (
          <EmptyState
            icon={<Zap className="w-6 h-6" />}
            title="No results found"
            description={`We couldn't find anything matching "${query}". Try different keywords or broaden your filters.`}
          />
        ) : (
          <div className="space-y-3">
            {results?.results.map((result) => (
              <ResultCard
                key={`${result.document_id}-${result.content_snippet.slice(0, 20)}`}
                result={result}
                query={query}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
