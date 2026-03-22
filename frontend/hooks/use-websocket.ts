"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type { Citation, WSIncomingMessage, WSOutgoingMessage } from "@/types";

interface UseWebSocketOptions {
  conversationId: string | null;
  onMessage?: (content: string, citations: Citation[]) => void;
  onStreamChunk?: (chunk: string) => void;
  onStreamEnd?: () => void;
  onError?: (error: string) => void;
}

interface UseWebSocketReturn {
  isConnected: boolean;
  isStreaming: boolean;
  sendMessage: (content: string, collectionIds?: string[]) => void;
  disconnect: () => void;
}

export function useWebSocket({
  conversationId,
  onMessage,
  onStreamChunk,
  onStreamEnd,
  onError,
}: UseWebSocketOptions): UseWebSocketReturn {
  const [isConnected, setIsConnected] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const citationsBuffer = useRef<Citation[]>([]);
  const messageBuffer = useRef<string>("");

  const connect = useCallback(() => {
    if (!conversationId) return;
    const token =
      typeof window !== "undefined" ? localStorage.getItem("kb_access_token") : null;
    const wsBase =
      process.env.NEXT_PUBLIC_WS_BASE_URL || "ws://localhost:8000/ws";
    const url = `${wsBase}/chat/${conversationId}?token=${token || ""}`;

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      pingIntervalRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          const ping: WSOutgoingMessage = { type: "ping" };
          ws.send(JSON.stringify(ping));
        }
      }, 30_000);
    };

    ws.onmessage = (event) => {
      try {
        const msg: WSIncomingMessage = JSON.parse(event.data as string);

        switch (msg.type) {
          case "stream_start":
            setIsStreaming(true);
            messageBuffer.current = "";
            citationsBuffer.current = [];
            break;

          case "stream_chunk":
            if (msg.content) {
              messageBuffer.current += msg.content;
              onStreamChunk?.(msg.content);
            }
            break;

          case "citation":
            if (msg.citations) {
              citationsBuffer.current.push(...msg.citations);
            }
            break;

          case "stream_end":
            setIsStreaming(false);
            onMessage?.(messageBuffer.current, citationsBuffer.current);
            onStreamEnd?.();
            messageBuffer.current = "";
            citationsBuffer.current = [];
            break;

          case "error":
            setIsStreaming(false);
            onError?.(msg.error || "An error occurred");
            break;
        }
      } catch {
        // ignore parse errors
      }
    };

    ws.onerror = () => {
      onError?.("WebSocket connection error");
    };

    ws.onclose = () => {
      setIsConnected(false);
      setIsStreaming(false);
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
    };
  }, [conversationId, onMessage, onStreamChunk, onStreamEnd, onError]);

  const disconnect = useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;
    if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
  }, []);

  useEffect(() => {
    if (conversationId) {
      connect();
    }
    return () => disconnect();
  }, [conversationId, connect, disconnect]);

  const sendMessage = useCallback(
    (content: string, collectionIds?: string[]) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
      const msg: WSOutgoingMessage = {
        type: "message",
        content,
        collection_ids: collectionIds,
      };
      wsRef.current.send(JSON.stringify(msg));
    },
    []
  );

  return { isConnected, isStreaming, sendMessage, disconnect };
}
