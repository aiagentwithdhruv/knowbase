"use client";

import { useState } from "react";
import { Search, Copy, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface TranscriptViewerProps {
  transcript: string;
}

export function TranscriptViewer({ transcript }: TranscriptViewerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(transcript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const highlightedText = searchQuery
    ? transcript.replace(
        new RegExp(`(${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"),
        '<mark class="bg-[#FEF3C7] text-[#92400E] rounded px-0.5">$1</mark>'
      )
    : transcript;

  const paragraphs = highlightedText.split(/\n\n+/);

  return (
    <div className="flex flex-col gap-3">
      {/* Controls */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7280]" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search in transcript…"
            className="w-full h-9 pl-9 pr-3 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0A66C2] focus:border-transparent"
            aria-label="Search transcript"
          />
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 h-9 px-3 bg-white border border-[#E5E7EB] rounded-lg text-sm text-[#374151] hover:bg-[#F3F6F8] transition-colors"
          aria-label="Copy transcript"
        >
          {copied ? (
            <CheckCircle className="w-4 h-4 text-[#057642]" />
          ) : (
            <Copy className="w-4 h-4" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      {/* Transcript content */}
      <div
        className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl p-4 max-h-96 overflow-y-auto"
        role="region"
        aria-label="Meeting transcript"
      >
        {paragraphs.map((para, i) => (
          <p
            key={i}
            className="text-sm text-[#374151] leading-relaxed mb-3 last:mb-0"
            dangerouslySetInnerHTML={{ __html: para }}
          />
        ))}
      </div>
    </div>
  );
}
