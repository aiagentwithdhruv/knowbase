"use client";

import { FileText, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Citation } from "@/types";

interface CitationCardProps {
  citation: Citation;
  index: number;
  className?: string;
}

export function CitationCard({ citation, index, className }: CitationCardProps) {
  return (
    <a
      href={`/documents/${citation.document_id}`}
      className={cn(
        "flex items-start gap-2.5 p-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] hover:bg-[#F3F6F8] hover:border-[#0A66C2]/30 transition-colors group",
        className
      )}
    >
      <div className="w-7 h-7 rounded-md bg-[#EFF6FF] flex items-center justify-center shrink-0">
        <FileText className="w-4 h-4 text-[#0A66C2]" aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className="text-xs font-semibold text-[#0A66C2]">[{index + 1}]</span>
          <span className="text-xs font-medium text-[#111827] truncate">
            {citation.document_title}
          </span>
        </div>
        {(citation.collection_name || citation.page_number) && (
          <p className="text-xs text-[#6B7280] truncate">
            {citation.collection_name}
            {citation.page_number ? ` · Page ${citation.page_number}` : ""}
          </p>
        )}
        <p className="text-xs text-[#374151] mt-1 line-clamp-2 leading-relaxed">
          {citation.content_snippet}
        </p>
      </div>
      <ExternalLink
        className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
        aria-hidden="true"
      />
    </a>
  );
}
