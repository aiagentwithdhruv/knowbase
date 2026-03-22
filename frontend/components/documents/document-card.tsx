"use client";

import { FileText, Globe, MoreVertical, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { formatBytes, formatDate } from "@/lib/utils";
import { DocumentStatusBadge } from "@/components/ui/badge";
import type { Document } from "@/types";

interface DocumentCardProps {
  document: Document;
  onDelete?: (id: string) => void;
  onReprocess?: (id: string) => void;
  className?: string;
}

const sourceIcons = {
  upload: FileText,
  url: Globe,
  google_drive: FileText,
  notion: FileText,
};

export function DocumentCard({
  document: doc,
  onDelete,
  onReprocess,
  className,
}: DocumentCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const Icon = sourceIcons[doc.source_type] ?? FileText;

  return (
    <div
      className={cn(
        "bg-white border border-[#E5E7EB] rounded-lg p-4 hover:border-[#0A66C2]/30 transition-colors",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5 text-[#0A66C2]" aria-hidden="true" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-[#111827] truncate">
                {doc.title}
              </h4>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <DocumentStatusBadge status={doc.status} />
                {doc.file_size_bytes && (
                  <span className="text-xs text-[#6B7280]">
                    {formatBytes(doc.file_size_bytes)}
                  </span>
                )}
                {doc.chunk_count > 0 && (
                  <span className="text-xs text-[#6B7280]">
                    {doc.chunk_count} chunks
                  </span>
                )}
              </div>
            </div>

            {/* Menu */}
            {(onDelete || onReprocess) && (
              <div className="relative shrink-0">
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  className="p-1 rounded text-[#9CA3AF] hover:text-[#374151] hover:bg-[#F3F6F8] transition-colors"
                  aria-label="Document options"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 top-full mt-1 w-40 bg-white border border-[#E5E7EB] rounded-lg shadow-md z-10">
                    {onReprocess && doc.status === "failed" && (
                      <button
                        onClick={() => {
                          onReprocess(doc.id);
                          setMenuOpen(false);
                        }}
                        className="flex items-center gap-2 w-full px-3 py-2 text-sm text-[#374151] hover:bg-[#F3F6F8]"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Reprocess
                      </button>
                    )}
                    {onDelete && (
                      <button
                        onClick={() => {
                          onDelete(doc.id);
                          setMenuOpen(false);
                        }}
                        className="flex items-center gap-2 w-full px-3 py-2 text-sm text-[#B91C1C] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {doc.error_message && (
            <p className="mt-1.5 text-xs text-[#B91C1C] truncate">
              {doc.error_message}
            </p>
          )}

          <p className="text-xs text-[#9CA3AF] mt-1.5">
            Added {formatDate(doc.created_at)}
          </p>
        </div>
      </div>
    </div>
  );
}
