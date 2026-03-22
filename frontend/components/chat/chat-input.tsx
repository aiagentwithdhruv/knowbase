"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Send } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatInputProps {
  onSend: (message: string) => void;
  isDisabled?: boolean;
  isStreaming?: boolean;
  placeholder?: string;
}

export function ChatInput({
  onSend,
  isDisabled = false,
  isStreaming = false,
  placeholder = "Ask anything about your company knowledge…",
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    const trimmed = value.trim();
    if (!trimmed || isDisabled || isStreaming) return;
    onSend(trimmed);
    setValue("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  };

  const canSend = value.trim().length > 0 && !isDisabled && !isStreaming;

  return (
    <div className="flex items-end gap-3 bg-white border border-[#E5E7EB] rounded-2xl px-4 py-3">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        onInput={handleInput}
        placeholder={placeholder}
        disabled={isDisabled || isStreaming}
        rows={1}
        className="flex-1 resize-none bg-transparent text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none disabled:opacity-50 leading-relaxed"
        style={{ minHeight: "24px", maxHeight: "180px" }}
        aria-label="Type your message"
      />
      <button
        onClick={handleSend}
        disabled={!canSend}
        className={cn(
          "w-8 h-8 rounded-full flex items-center justify-center transition-colors shrink-0",
          canSend
            ? "bg-[#0A66C2] text-white hover:bg-[#004182]"
            : "bg-[#F3F6F8] text-[#9CA3AF] cursor-not-allowed"
        )}
        aria-label="Send message"
      >
        <Send className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
