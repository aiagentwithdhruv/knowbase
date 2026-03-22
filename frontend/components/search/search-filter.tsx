"use client";

import { useState } from "react";
import { Filter, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Collection, SearchFilters } from "@/types";

interface SearchFilterProps {
  filters: SearchFilters;
  collections: Collection[];
  onChange: (filters: SearchFilters) => void;
}

export function SearchFilter({ filters, collections, onChange }: SearchFilterProps) {
  const [isOpen, setIsOpen] = useState(false);

  const toggleCollection = (id: string) => {
    const current = filters.collection_ids || [];
    const next = current.includes(id)
      ? current.filter((c) => c !== id)
      : [...current, id];
    onChange({ ...filters, collection_ids: next.length ? next : undefined });
  };

  const hasFilters =
    (filters.collection_ids?.length ?? 0) > 0 ||
    filters.date_from ||
    filters.date_to;

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen((o) => !o)}
        className={cn(
          "flex items-center gap-2 h-9 px-3 rounded-lg border text-sm font-medium transition-colors",
          hasFilters
            ? "bg-[#EFF6FF] border-[#0A66C2] text-[#0A66C2]"
            : "bg-white border-[#E5E7EB] text-[#374151] hover:bg-[#F3F6F8]"
        )}
        aria-expanded={isOpen}
      >
        <Filter className="w-4 h-4" aria-hidden="true" />
        Filters
        {hasFilters && (
          <span className="w-4 h-4 rounded-full bg-[#0A66C2] text-white text-xs flex items-center justify-center">
            {(filters.collection_ids?.length ?? 0) + (filters.date_from ? 1 : 0)}
          </span>
        )}
        <ChevronDown
          className={cn("w-4 h-4 transition-transform", isOpen && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-72 bg-white border border-[#E5E7EB] rounded-xl shadow-md z-10 p-4">
          {/* Collections filter */}
          <div className="mb-4">
            <p className="text-xs font-semibold text-[#111827] uppercase tracking-wide mb-2">
              Collections
            </p>
            <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
              {collections.map((col) => (
                <label
                  key={col.id}
                  className="flex items-center gap-2 cursor-pointer hover:text-[#0A66C2]"
                >
                  <input
                    type="checkbox"
                    checked={(filters.collection_ids || []).includes(col.id)}
                    onChange={() => toggleCollection(col.id)}
                    className="w-4 h-4 rounded border-[#D1D5DB] text-[#0A66C2] focus:ring-[#0A66C2]"
                  />
                  <span className="text-sm text-[#374151]">{col.name}</span>
                  <span className="ml-auto text-xs text-[#9CA3AF]">
                    {col.document_count}
                  </span>
                </label>
              ))}
              {collections.length === 0 && (
                <p className="text-xs text-[#6B7280]">No collections available</p>
              )}
            </div>
          </div>

          {/* Date range filter */}
          <div className="mb-4">
            <p className="text-xs font-semibold text-[#111827] uppercase tracking-wide mb-2">
              Date range
            </p>
            <div className="flex gap-2">
              <input
                type="date"
                value={filters.date_from || ""}
                onChange={(e) =>
                  onChange({ ...filters, date_from: e.target.value || undefined })
                }
                className="flex-1 h-8 px-2 text-xs border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0A66C2]"
                aria-label="From date"
              />
              <input
                type="date"
                value={filters.date_to || ""}
                onChange={(e) =>
                  onChange({ ...filters, date_to: e.target.value || undefined })
                }
                className="flex-1 h-8 px-2 text-xs border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0A66C2]"
                aria-label="To date"
              />
            </div>
          </div>

          <button
            onClick={() => {
              onChange({});
              setIsOpen(false);
            }}
            className="w-full text-xs text-[#6B7280] hover:text-[#B91C1C] text-center py-1"
          >
            Clear all filters
          </button>
        </div>
      )}
    </div>
  );
}
