"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquare, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatRelativeDate, truncate } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import type { Conversation } from "@/types";

interface ConversationListProps {
  conversations: Conversation[];
  isLoading: boolean;
  onNew: () => void;
  onDelete: (id: string) => void;
}

export function ConversationList({
  conversations,
  isLoading,
  onNew,
  onDelete,
}: ConversationListProps) {
  const pathname = usePathname();

  return (
    <div className="flex flex-col h-full">
      {/* New chat button */}
      <div className="p-3 border-b border-[#E5E7EB]">
        <button
          onClick={onNew}
          className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg bg-[#0A66C2] text-white text-sm font-semibold hover:bg-[#004182] transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          New conversation
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-2 py-2">
        {isLoading ? (
          <div className="flex flex-col gap-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="px-2 py-2.5">
                <Skeleton className="h-3.5 w-5/6 mb-1.5" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center px-4">
            <MessageSquare className="w-8 h-8 text-[#9CA3AF] mb-2" aria-hidden="true" />
            <p className="text-xs text-[#6B7280]">No conversations yet</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-0.5" role="list">
            {conversations.map((conv) => {
              const isActive =
                pathname === `/chat/${conv.id}` || pathname === "/chat";
              return (
                <li key={conv.id}>
                  <div
                    className={cn(
                      "group relative flex items-center gap-2 px-3 py-2.5 rounded-lg cursor-pointer transition-colors",
                      isActive
                        ? "bg-[#EFF6FF] text-[#0A66C2]"
                        : "text-[#374151] hover:bg-[#F3F6F8]"
                    )}
                  >
                    <Link
                      href={`/chat/${conv.id}`}
                      className="flex-1 min-w-0"
                      aria-current={isActive ? "page" : undefined}
                    >
                      <p className="text-sm font-medium truncate leading-snug">
                        {truncate(conv.title || "Untitled conversation", 40)}
                      </p>
                      <p className="text-xs text-[#9CA3AF] mt-0.5">
                        {formatRelativeDate(conv.last_message_at || conv.created_at)}
                      </p>
                    </Link>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        onDelete(conv.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 shrink-0 p-1 rounded text-[#9CA3AF] hover:text-[#B91C1C] transition-all"
                      aria-label={`Delete conversation: ${conv.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
