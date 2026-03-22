"use client";

import { ThumbsUp, ThumbsDown } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { formatRelativeDate } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { CitationCard } from "./citation-card";
import type { Citation, Message } from "@/types";

interface MessageBubbleProps {
  message: Message;
  userName?: string;
  onFeedback?: (messageId: string, feedback: "positive" | "negative") => void;
}

function AIIcon() {
  return (
    <div className="w-8 h-8 rounded-full bg-[#0A66C2] flex items-center justify-center shrink-0">
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M12 3L4 9L12 15L20 9L12 3Z"
          stroke="white"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M4 15L12 21L20 15"
          stroke="white"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

interface StreamingBubbleProps {
  content: string;
  citations: Citation[];
}

export function StreamingBubble({ content, citations }: StreamingBubbleProps) {
  return (
    <div className="flex gap-3">
      <AIIcon />
      <div className="flex-1 max-w-[75%]">
        <div className="bg-white border border-[#E5E7EB] rounded-2xl rounded-tl-sm px-4 py-3">
          <div className="text-sm text-[#111827] leading-relaxed whitespace-pre-wrap">
            {content}
            <span className="streaming-cursor" />
          </div>
        </div>
        {citations.length > 0 && (
          <div className="mt-2 grid grid-cols-1 gap-2">
            {citations.map((c, i) => (
              <CitationCard key={c.chunk_id} citation={c} index={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function MessageBubble({
  message,
  userName = "You",
  onFeedback,
}: MessageBubbleProps) {
  const [feedback, setFeedback] = useState<"positive" | "negative" | null>(
    message.feedback || null
  );
  const isUser = message.role === "user";

  const handleFeedback = (type: "positive" | "negative") => {
    if (feedback) return;
    setFeedback(type);
    onFeedback?.(message.id, type);
  };

  if (isUser) {
    return (
      <div className="flex justify-end gap-3">
        <div className="flex flex-col items-end max-w-[75%]">
          <div className="bg-[#0A66C2] text-white rounded-2xl rounded-tr-sm px-4 py-3">
            <p className="text-sm leading-relaxed whitespace-pre-wrap">
              {message.content}
            </p>
          </div>
          <span className="text-xs text-[#9CA3AF] mt-1">
            {formatRelativeDate(message.created_at)}
          </span>
        </div>
        <Avatar name={userName} size="sm" className="mt-1" />
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      <AIIcon />
      <div className="flex-1 max-w-[75%]">
        <div className="bg-white border border-[#E5E7EB] rounded-2xl rounded-tl-sm px-4 py-3">
          <p className="text-sm text-[#111827] leading-relaxed whitespace-pre-wrap">
            {message.content}
          </p>
        </div>

        {/* Citations */}
        {message.citations && message.citations.length > 0 && (
          <div className="mt-2 grid grid-cols-1 gap-2">
            <p className="text-xs font-medium text-[#6B7280] mb-1">
              Sources ({message.citations.length})
            </p>
            {message.citations.map((c, i) => (
              <CitationCard key={c.chunk_id} citation={c} index={i} />
            ))}
          </div>
        )}

        {/* Feedback & meta */}
        <div className="flex items-center gap-3 mt-1.5">
          <span className="text-xs text-[#9CA3AF]">
            {formatRelativeDate(message.created_at)}
          </span>
          {message.cost_usd !== undefined && (
            <span className="text-xs text-[#9CA3AF]">
              ${(message.cost_usd * 100).toFixed(2)}¢
            </span>
          )}
          <div className="flex items-center gap-1 ml-auto">
            <button
              onClick={() => handleFeedback("positive")}
              disabled={!!feedback}
              className={cn(
                "p-1 rounded transition-colors",
                feedback === "positive"
                  ? "text-[#057642]"
                  : "text-[#9CA3AF] hover:text-[#057642]",
                feedback && feedback !== "positive" && "opacity-30"
              )}
              aria-label="Mark response as helpful"
              title="Helpful"
            >
              <ThumbsUp className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleFeedback("negative")}
              disabled={!!feedback}
              className={cn(
                "p-1 rounded transition-colors",
                feedback === "negative"
                  ? "text-[#B91C1C]"
                  : "text-[#9CA3AF] hover:text-[#B91C1C]",
                feedback && feedback !== "negative" && "opacity-30"
              )}
              aria-label="Mark response as not helpful"
              title="Not helpful"
            >
              <ThumbsDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
