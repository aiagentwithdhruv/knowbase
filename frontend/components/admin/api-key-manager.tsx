"use client";

import { useState } from "react";
import { Key, Copy, Trash2, Plus, CheckCircle } from "lucide-react";
import { formatDate, formatRelativeDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import type { APIKey } from "@/types";

interface APIKeyManagerProps {
  keys: APIKey[];
  onRevoke: (id: string) => void;
  onCreate: (data: {
    name: string;
    scopes: string[];
  }) => Promise<{ key: string } & APIKey>;
}

export function APIKeyManager({ keys, onRevoke, onCreate }: APIKeyManagerProps) {
  const [creating, setCreating] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [newKeyValue, setNewKeyValue] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCreate = async () => {
    if (!newKeyName.trim()) return;
    setIsLoading(true);
    try {
      const result = await onCreate({
        name: newKeyName.trim(),
        scopes: ["read", "write"],
      });
      setNewKeyValue(result.key);
      setNewKeyName("");
      setCreating(false);
    } finally {
      setIsLoading(false);
    }
  };

  const copyKey = async () => {
    if (!newKeyValue) return;
    await navigator.clipboard.writeText(newKeyValue);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* New key revealed */}
      {newKeyValue && (
        <div className="p-4 bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg">
          <p className="text-sm font-medium text-[#057642] mb-2">
            API key created — copy it now, it will not be shown again
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-sm font-mono bg-white border border-[#A7F3D0] rounded px-3 py-2 truncate">
              {newKeyValue}
            </code>
            <button
              onClick={copyKey}
              className="shrink-0 flex items-center gap-1.5 px-3 py-2 text-sm bg-[#057642] text-white rounded-lg hover:bg-[#065f38] transition-colors"
            >
              {copied ? (
                <CheckCircle className="w-4 h-4" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <button
            onClick={() => setNewKeyValue(null)}
            className="text-xs text-[#057642] mt-2 hover:underline"
          >
            I have saved this key
          </button>
        </div>
      )}

      {/* Keys list */}
      <div className="space-y-2">
        {keys.map((key) => (
          <div
            key={key.id}
            className="flex items-center gap-3 p-3 bg-white border border-[#E5E7EB] rounded-lg"
          >
            <Key className="w-4 h-4 text-[#6B7280] shrink-0" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#111827]">{key.name}</p>
              <div className="flex items-center gap-2 mt-0.5">
                <code className="text-xs text-[#6B7280] font-mono">
                  {key.key_prefix}…
                </code>
                {key.last_used_at && (
                  <span className="text-xs text-[#9CA3AF]">
                    Last used {formatRelativeDate(key.last_used_at)}
                  </span>
                )}
                {key.expires_at && (
                  <span className="text-xs text-[#B45309]">
                    Expires {formatDate(key.expires_at)}
                  </span>
                )}
              </div>
            </div>
            <Badge variant={key.is_active ? "success" : "muted"}>
              {key.is_active ? "Active" : "Revoked"}
            </Badge>
            {key.is_active && (
              <button
                onClick={() => onRevoke(key.id)}
                className="p-1.5 rounded text-[#9CA3AF] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                aria-label={`Revoke key ${key.name}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
        {keys.length === 0 && (
          <p className="text-sm text-[#6B7280] text-center py-4">
            No API keys yet
          </p>
        )}
      </div>

      <Button
        variant="secondary"
        size="sm"
        onClick={() => setCreating(true)}
      >
        <Plus className="w-4 h-4" aria-hidden="true" />
        Create API key
      </Button>

      <Modal
        isOpen={creating}
        onClose={() => setCreating(false)}
        title="Create API key"
        description="API keys allow external services to access the KnowBase API."
        size="sm"
      >
        <div className="space-y-4">
          <Input
            label="Key name"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            placeholder="e.g., Production integration"
          />
          <div className="flex justify-end gap-2">
            <Button variant="tertiary" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} isLoading={isLoading}>
              Create key
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
