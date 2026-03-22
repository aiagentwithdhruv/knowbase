"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { AI_MODELS } from "@/lib/constants";
import type { AIConfig } from "@/types";

interface ConfigPanelProps {
  config: AIConfig;
  onSave: (config: Partial<AIConfig>) => Promise<void>;
  isLoading?: boolean;
}

export function ConfigPanel({ config, onSave, isLoading = false }: ConfigPanelProps) {
  const [form, setForm] = useState<AIConfig>({ ...config });
  const [saved, setSaved] = useState(false);

  const update = (key: keyof AIConfig, value: string | number) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSave = async () => {
    await onSave(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-5">
      {/* Models */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-[#111827] mb-1.5">
            Reasoning model
          </label>
          <select
            value={form.reasoning_model}
            onChange={(e) => update("reasoning_model", e.target.value)}
            className="w-full h-10 px-3 text-sm border border-[#D1D5DB] bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]"
          >
            {AI_MODELS.reasoning.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-[#111827] mb-1.5">
            Classification model
          </label>
          <select
            value={form.classification_model}
            onChange={(e) => update("classification_model", e.target.value)}
            className="w-full h-10 px-3 text-sm border border-[#D1D5DB] bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]"
          >
            {AI_MODELS.classification.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-[#111827] mb-1.5">
          Embedding model
        </label>
        <select
          value={form.embedding_model}
          onChange={(e) => update("embedding_model", e.target.value)}
          className="w-full h-10 px-3 text-sm border border-[#D1D5DB] bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]"
        >
          {AI_MODELS.embedding.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      {/* Parameters */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-[#111827] mb-1.5">
            Temperature
            <span className="ml-1 text-[#6B7280] font-normal">({form.temperature})</span>
          </label>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={form.temperature}
            onChange={(e) => update("temperature", parseFloat(e.target.value))}
            className="w-full accent-[#0A66C2]"
            aria-label="Temperature"
          />
          <div className="flex justify-between text-xs text-[#9CA3AF] mt-0.5">
            <span>Precise</span>
            <span>Creative</span>
          </div>
        </div>
        <div>
          <Input
            label="Max tokens"
            type="number"
            value={form.max_tokens}
            onChange={(e) => update("max_tokens", parseInt(e.target.value))}
            min={256}
            max={8192}
            hint="Max response length"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Input
            label="Max chunks per query"
            type="number"
            value={form.max_chunks_per_query}
            onChange={(e) => update("max_chunks_per_query", parseInt(e.target.value))}
            min={1}
            max={20}
            hint="RAG retrieval depth"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#111827] mb-1.5">
            Similarity threshold
            <span className="ml-1 text-[#6B7280] font-normal">({form.similarity_threshold})</span>
          </label>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={form.similarity_threshold}
            onChange={(e) => update("similarity_threshold", parseFloat(e.target.value))}
            className="w-full accent-[#0A66C2]"
            aria-label="Similarity threshold"
          />
          <div className="flex justify-between text-xs text-[#9CA3AF] mt-0.5">
            <span>Broad</span>
            <span>Strict</span>
          </div>
        </div>
      </div>

      <Textarea
        label="System prompt"
        value={form.system_prompt}
        onChange={(e) => update("system_prompt", e.target.value)}
        rows={5}
        placeholder="You are a helpful knowledge assistant for {organization_name}…"
        hint="Use {organization_name} as a placeholder for the org name"
      />

      <div className="flex items-center justify-end gap-2">
        {saved && (
          <span className="text-sm text-[#057642] font-medium">Changes saved</span>
        )}
        <Button onClick={handleSave} isLoading={isLoading}>
          Save configuration
        </Button>
      </div>
    </div>
  );
}
