"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import type { Collection } from "@/types";

interface CollectionFormProps {
  initial?: Partial<Collection>;
  onSubmit: (data: {
    name: string;
    description?: string;
    access_type: Collection["access_type"];
    color?: string;
  }) => Promise<void>;
  onCancel?: () => void;
  isLoading?: boolean;
}

const COLORS = [
  "#0A66C2", "#057642", "#B45309", "#7C3AED",
  "#DC2626", "#0891B2", "#9333EA", "#16A34A",
];

export function CollectionForm({
  initial,
  onSubmit,
  onCancel,
  isLoading = false,
}: CollectionFormProps) {
  const [name, setName] = useState(initial?.name || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [accessType, setAccessType] = useState<Collection["access_type"]>(
    initial?.access_type || "organization"
  );
  const [color, setColor] = useState(initial?.color || COLORS[0]);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Collection name is required");
      return;
    }
    setError("");
    await onSubmit({
      name: name.trim(),
      description: description.trim() || undefined,
      access_type: accessType,
      color,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="Collection name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g., Engineering Docs"
        error={error}
        required
      />

      <Textarea
        label="Description (optional)"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="What kind of knowledge is stored here?"
        rows={3}
      />

      <div>
        <label className="block text-sm font-medium text-[#111827] mb-1.5">
          Access level
        </label>
        <div className="flex gap-2">
          {(["private", "department", "organization"] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setAccessType(level)}
              className={`flex-1 py-2 px-3 rounded-lg border text-sm font-medium capitalize transition-colors ${
                accessType === level
                  ? "bg-[#EFF6FF] border-[#0A66C2] text-[#0A66C2]"
                  : "bg-white border-[#E5E7EB] text-[#374151] hover:bg-[#F3F6F8]"
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-[#111827] mb-1.5">
          Color
        </label>
        <div className="flex gap-2 flex-wrap">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`w-7 h-7 rounded-full transition-all ${
                color === c ? "ring-2 ring-offset-2 ring-[#111827] scale-110" : "hover:scale-110"
              }`}
              style={{ backgroundColor: c }}
              aria-label={`Select color ${c}`}
            />
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel && (
          <Button type="button" variant="tertiary" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" isLoading={isLoading}>
          {initial?.id ? "Save changes" : "Create collection"}
        </Button>
      </div>
    </form>
  );
}
