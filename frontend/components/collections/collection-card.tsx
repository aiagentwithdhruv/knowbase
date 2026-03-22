"use client";

import Link from "next/link";
import { FolderOpen, FileText, Lock, Globe, Building2, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { Collection } from "@/types";

interface CollectionCardProps {
  collection: Collection;
  onEdit?: (collection: Collection) => void;
  onDelete?: (id: string) => void;
  className?: string;
}

const accessIcons = {
  private: Lock,
  department: Building2,
  organization: Globe,
};

const accessLabels = {
  private: "Private",
  department: "Department",
  organization: "Organization",
};

export function CollectionCard({
  collection,
  onEdit,
  onDelete,
  className,
}: CollectionCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const AccessIcon = accessIcons[collection.access_type];

  return (
    <div
      className={cn(
        "bg-white border border-[#E5E7EB] rounded-lg p-5 hover:border-[#0A66C2]/30 transition-colors group",
        className
      )}
    >
      <div className="flex items-start justify-between mb-3">
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: collection.color ? `${collection.color}20` : "#EFF6FF" }}
        >
          <FolderOpen
            className="w-5 h-5"
            style={{ color: collection.color || "#0A66C2" }}
            aria-hidden="true"
          />
        </div>

        {(onEdit || onDelete) && (
          <div className="relative">
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="p-1 rounded text-[#9CA3AF] hover:text-[#374151] hover:bg-[#F3F6F8] opacity-0 group-hover:opacity-100 transition-all"
              aria-label="Collection options"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-full mt-1 w-36 bg-white border border-[#E5E7EB] rounded-lg shadow-md z-10">
                {onEdit && (
                  <button
                    onClick={() => {
                      onEdit(collection);
                      setMenuOpen(false);
                    }}
                    className="flex items-center gap-2 w-full px-3 py-2 text-sm text-[#374151] hover:bg-[#F3F6F8]"
                  >
                    <Pencil className="w-4 h-4" />
                    Edit
                  </button>
                )}
                {onDelete && (
                  <button
                    onClick={() => {
                      onDelete(collection.id);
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

      <Link href={`/admin/collections/${collection.id}`}>
        <h3 className="text-sm font-semibold text-[#111827] mb-1 hover:text-[#0A66C2] transition-colors">
          {collection.name}
        </h3>
      </Link>

      {collection.description && (
        <p className="text-xs text-[#6B7280] leading-relaxed mb-3 line-clamp-2">
          {collection.description}
        </p>
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1 text-xs text-[#6B7280]">
          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{collection.document_count} documents</span>
        </div>
        <div className="flex items-center gap-1 text-xs text-[#6B7280]">
          <AccessIcon className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{accessLabels[collection.access_type]}</span>
        </div>
      </div>

      <p className="text-xs text-[#9CA3AF] mt-2">
        Created {formatDate(collection.created_at)}
      </p>
    </div>
  );
}
