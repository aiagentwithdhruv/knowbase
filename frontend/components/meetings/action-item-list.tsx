"use client";

import { useState } from "react";
import { CheckSquare, Square, User, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { ActionItem } from "@/types";

interface ActionItemListProps {
  items: ActionItem[];
  onStatusChange?: (itemId: string, status: ActionItem["status"]) => void;
}

const statusLabels: Record<ActionItem["status"], string> = {
  open: "Open",
  in_progress: "In Progress",
  completed: "Completed",
};

const statusBadgeVariant: Record<ActionItem["status"], "muted" | "info" | "success"> = {
  open: "muted",
  in_progress: "info",
  completed: "success",
};

export function ActionItemList({ items, onStatusChange }: ActionItemListProps) {
  const [localStatuses, setLocalStatuses] = useState<
    Record<string, ActionItem["status"]>
  >({});

  const getStatus = (item: ActionItem) => localStatuses[item.id] || item.status;

  const toggleComplete = (item: ActionItem) => {
    const current = getStatus(item);
    const next: ActionItem["status"] =
      current === "completed" ? "open" : "completed";
    setLocalStatuses((prev) => ({ ...prev, [item.id]: next }));
    onStatusChange?.(item.id, next);
  };

  if (items.length === 0) {
    return (
      <p className="text-sm text-[#6B7280] text-center py-4">
        No action items extracted from this meeting.
      </p>
    );
  }

  const openItems = items.filter((i) => getStatus(i) !== "completed");
  const completedItems = items.filter((i) => getStatus(i) === "completed");

  return (
    <div className="space-y-2">
      <p className="text-xs text-[#6B7280] font-medium mb-3">
        {openItems.length} open · {completedItems.length} completed
      </p>

      {/* Open items */}
      {openItems.map((item) => (
        <div
          key={item.id}
          className="flex items-start gap-3 p-3 bg-white border border-[#E5E7EB] rounded-lg"
        >
          <button
            onClick={() => toggleComplete(item)}
            className="mt-0.5 shrink-0 text-[#D1D5DB] hover:text-[#0A66C2] transition-colors"
            aria-label={`Mark "${item.description}" as complete`}
          >
            <Square className="w-4 h-4" />
          </button>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-[#111827] leading-relaxed">{item.description}</p>
            <div className="flex items-center gap-3 mt-1.5 flex-wrap">
              {item.assignee && (
                <span className="flex items-center gap-1 text-xs text-[#6B7280]">
                  <User className="w-3.5 h-3.5" aria-hidden="true" />
                  {item.assignee}
                </span>
              )}
              {item.due_date && (
                <span className="flex items-center gap-1 text-xs text-[#6B7280]">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  {formatDate(item.due_date)}
                </span>
              )}
              <Badge variant={statusBadgeVariant[getStatus(item)]}>
                {statusLabels[getStatus(item)]}
              </Badge>
            </div>
          </div>
        </div>
      ))}

      {/* Completed items */}
      {completedItems.length > 0 && (
        <>
          <p className="text-xs font-medium text-[#6B7280] pt-2">Completed</p>
          {completedItems.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-3 p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg opacity-60"
            >
              <button
                onClick={() => toggleComplete(item)}
                className="mt-0.5 shrink-0 text-[#057642]"
                aria-label={`Mark "${item.description}" as open`}
              >
                <CheckSquare className="w-4 h-4" />
              </button>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-[#6B7280] leading-relaxed line-through">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
