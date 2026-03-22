import { FileText, Globe, Link2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate, truncate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { SearchResult } from "@/types";

interface ResultCardProps {
  result: SearchResult;
  query?: string;
  className?: string;
}

const sourceIcons = {
  upload: FileText,
  url: Globe,
  google_drive: Link2,
  notion: Link2,
};

export function ResultCard({ result, query, className }: ResultCardProps) {
  const Icon = sourceIcons[result.source_type] ?? FileText;
  const relevancePct = Math.round(result.relevance_score * 100);

  return (
    <a
      href={`/documents/${result.document_id}`}
      className={cn(
        "block bg-white border border-[#E5E7EB] rounded-lg p-4 hover:border-[#0A66C2]/40 hover:bg-[#FAFBFE] transition-colors group",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] flex items-center justify-center shrink-0 mt-0.5">
          <Icon className="w-4 h-4 text-[#0A66C2]" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h3 className="text-sm font-semibold text-[#111827] truncate group-hover:text-[#0A66C2] transition-colors">
              {result.document_title}
            </h3>
            {result.collection_name && (
              <Badge variant="info" className="text-xs shrink-0">
                {result.collection_name}
              </Badge>
            )}
          </div>

          {/* Snippet */}
          <p
            className="text-sm text-[#374151] leading-relaxed line-clamp-3"
            dangerouslySetInnerHTML={{
              __html: query
                ? result.content_snippet.replace(
                    new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"),
                    '<mark class="bg-[#FEF3C7] text-[#92400E] rounded px-0.5">$1</mark>'
                  )
                : result.content_snippet,
            }}
          />

          <div className="flex items-center gap-3 mt-2">
            {result.page_number && (
              <span className="text-xs text-[#6B7280]">
                Page {result.page_number}
              </span>
            )}
            {result.section && (
              <span className="text-xs text-[#6B7280]">
                {truncate(result.section, 30)}
              </span>
            )}
            <span className="text-xs text-[#6B7280]">
              {formatDate(result.created_at)}
            </span>
            <span
              className={cn(
                "ml-auto text-xs font-medium",
                relevancePct >= 80
                  ? "text-[#057642]"
                  : relevancePct >= 60
                  ? "text-[#B45309]"
                  : "text-[#6B7280]"
              )}
            >
              {relevancePct}% match
            </span>
          </div>
        </div>
      </div>
    </a>
  );
}
