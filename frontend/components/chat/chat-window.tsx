"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { MessageSquareDashed, Wifi, WifiOff } from "lucide-react";
import { useWebSocket } from "@/hooks/use-websocket";
import { chatService } from "@/services/chat";
import { MessageBubble, StreamingBubble } from "./message-bubble";
import { ChatInput } from "./chat-input";
import { TypingIndicator } from "./typing-indicator";
import { MessageSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import type { Citation, Message } from "@/types";

interface ChatWindowProps {
  conversationId: string;
  userName?: string;
}

export function ChatWindow({ conversationId, userName = "You" }: ChatWindowProps) {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [streamingContent, setStreamingContent] = useState("");
  const [streamingCitations, setStreamingCitations] = useState<Citation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Load history
  useEffect(() => {
    setIsLoadingHistory(true);
    setError(null);
    chatService
      .getMessages(conversationId)
      .then((msgs) => setMessages(msgs))
      .catch(() => setError("Failed to load conversation history"))
      .finally(() => setIsLoadingHistory(false));
  }, [conversationId]);

  // Auto-scroll to bottom
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingContent]);

  const handleMessage = useCallback((content: string, citations: Citation[]) => {
    setStreamingContent("");
    setStreamingCitations([]);
    setMessages((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).slice(2),
        conversation_id: conversationId,
        role: "assistant",
        content,
        citations,
        created_at: new Date().toISOString(),
      },
    ]);
  }, [conversationId]);

  const handleStreamChunk = useCallback((chunk: string) => {
    setStreamingContent((prev) => prev + chunk);
  }, []);

  const handleStreamEnd = useCallback(() => {
    // handled in handleMessage
  }, []);

  const handleWSError = useCallback((err: string) => {
    setError(err);
    setStreamingContent("");
  }, []);

  const { isConnected, isStreaming, sendMessage } = useWebSocket({
    conversationId,
    onMessage: handleMessage,
    onStreamChunk: handleStreamChunk,
    onStreamEnd: handleStreamEnd,
    onError: handleWSError,
  });

  const handleSend = useCallback(
    (content: string) => {
      if (!isConnected) {
        setError("Not connected. Please refresh the page.");
        return;
      }
      // Optimistically add user message
      setMessages((prev) => [
        ...prev,
        {
          id: `temp-${Date.now()}`,
          conversation_id: conversationId,
          role: "user",
          content,
          created_at: new Date().toISOString(),
        },
      ]);
      sendMessage(content);
    },
    [isConnected, conversationId, sendMessage]
  );

  const handleFeedback = useCallback(
    async (messageId: string, feedback: "positive" | "negative") => {
      try {
        await chatService.sendFeedback(messageId, feedback);
      } catch {
        // silently fail feedback
      }
    },
    []
  );

  return (
    <div className="flex flex-col h-full">
      {/* Connection status bar */}
      {!isConnected && !isLoadingHistory && (
        <div className="flex items-center gap-2 px-4 py-2 bg-[#FFFBEB] border-b border-[#FDE68A] text-sm text-[#B45309]">
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          Reconnecting to AI chat…
        </div>
      )}

      {/* Messages area */}
      <div
        className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-6"
        aria-label="Chat messages"
        aria-live="polite"
      >
        {isLoadingHistory ? (
          <>
            <MessageSkeleton />
            <MessageSkeleton isUser />
            <MessageSkeleton />
          </>
        ) : error ? (
          <div className="flex items-center justify-center flex-1">
            <p className="text-sm text-[#B91C1C]">{error}</p>
          </div>
        ) : messages.length === 0 && !isStreaming ? (
          <div className="flex flex-col items-center justify-center flex-1 text-center">
            <EmptyState
              icon={<MessageSquareDashed className="w-6 h-6" />}
              title="Ask your knowledge base"
              description="Type a question below to search across all company documents, meeting summaries, and knowledge collections."
            />
            <div className="mt-6 grid grid-cols-1 gap-2 w-full max-w-md">
              {[
                "What is our engineering onboarding process?",
                "Summarize the last product meeting decisions",
                "What are our data retention policies?",
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => handleSend(suggestion)}
                  className="text-left px-4 py-2.5 rounded-lg border border-[#E5E7EB] text-sm text-[#374151] hover:bg-[#F3F6F8] hover:border-[#0A66C2]/30 transition-colors"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                userName={userName}
                onFeedback={handleFeedback}
              />
            ))}
            {isStreaming && streamingContent && (
              <StreamingBubble
                content={streamingContent}
                citations={streamingCitations}
              />
            )}
            {isStreaming && !streamingContent && <TypingIndicator />}
          </>
        )}
        <div ref={bottomRef} aria-hidden="true" />
      </div>

      {/* Input */}
      <div className="px-6 pb-6 pt-2 border-t border-[#E5E7EB] bg-[#F3F6F8]">
        <ChatInput
          onSend={handleSend}
          isDisabled={!isConnected}
          isStreaming={isStreaming}
        />
        <div className="flex items-center justify-between mt-2 px-1">
          <p className="text-xs text-[#9CA3AF]">
            Press Enter to send · Shift+Enter for new line
          </p>
          <div className="flex items-center gap-1 text-xs">
            {isConnected ? (
              <Wifi className="w-3 h-3 text-[#057642]" aria-hidden="true" />
            ) : (
              <WifiOff className="w-3 h-3 text-[#9CA3AF]" aria-hidden="true" />
            )}
            <span className={isConnected ? "text-[#057642]" : "text-[#9CA3AF]"}>
              {isConnected ? "Connected" : "Disconnected"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
