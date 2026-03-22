"use client";

import { useEffect, useState } from "react";
import { Settings, Key, Bot } from "lucide-react";
import { ConfigPanel } from "@/components/admin/config-panel";
import { APIKeyManager } from "@/components/admin/api-key-manager";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { adminService } from "@/services/admin";
import { useToast } from "@/components/ui/toast";
import type { AIConfig, APIKey } from "@/types";

const tabs = [
  { id: "ai", label: "AI Configuration" },
  { id: "api-keys", label: "API Keys" },
];

export default function AdminSettingsPage() {
  const [aiConfig, setAIConfig] = useState<AIConfig | null>(null);
  const [apiKeys, setAPIKeys] = useState<APIKey[]>([]);
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const { toast, ToastContainer } = useToast();

  useEffect(() => {
    Promise.all([
      adminService.getAIConfig(),
      adminService.listAPIKeys(),
    ])
      .then(([config, keys]) => {
        setAIConfig(config);
        setAPIKeys(keys);
      })
      .catch(() => toast.error("Failed to load settings"))
      .finally(() => setIsLoadingConfig(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveAI = async (data: Partial<AIConfig>) => {
    setIsSavingConfig(true);
    try {
      const updated = await adminService.updateAIConfig(data);
      setAIConfig(updated);
      toast.success("AI configuration saved");
    } catch {
      toast.error("Failed to save configuration");
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    if (!confirm("Revoke this API key? This action cannot be undone.")) return;
    await adminService.revokeAPIKey(id);
    setAPIKeys((prev) =>
      prev.map((k) => (k.id === id ? { ...k, is_active: false } : k))
    );
    toast.success("API key revoked");
  };

  const handleCreateKey = async (data: { name: string; scopes: string[] }) => {
    const result = await adminService.createAPIKey(data);
    setAPIKeys((prev) => [result, ...prev]);
    toast.success("API key created");
    return result;
  };

  return (
    <div className="px-8 py-6">
      <PageHeader
        title="Settings"
        description="Configure AI models, system prompts, and API integrations"
      />

      <Tabs tabs={tabs} defaultTab="ai">
        {(activeTab) => (
          <>
            {activeTab === "ai" && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Bot className="w-4 h-4 text-[#0A66C2]" aria-hidden="true" />
                    <CardTitle>AI Model Configuration</CardTitle>
                  </div>
                </CardHeader>
                {isLoadingConfig ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <Skeleton className="h-10 rounded-lg" />
                      <Skeleton className="h-10 rounded-lg" />
                    </div>
                    <Skeleton className="h-10 rounded-lg" />
                    <Skeleton className="h-32 rounded-lg" />
                  </div>
                ) : aiConfig ? (
                  <ConfigPanel
                    config={aiConfig}
                    onSave={handleSaveAI}
                    isLoading={isSavingConfig}
                  />
                ) : (
                  <p className="text-sm text-[#B91C1C]">
                    Failed to load configuration
                  </p>
                )}
              </Card>
            )}

            {activeTab === "api-keys" && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Key className="w-4 h-4 text-[#6B7280]" aria-hidden="true" />
                    <CardTitle>API Keys</CardTitle>
                  </div>
                  <p className="text-xs text-[#6B7280]">
                    Manage API keys for external integrations. Keys have read and write access by default.
                  </p>
                </CardHeader>
                <APIKeyManager
                  keys={apiKeys}
                  onRevoke={handleRevokeKey}
                  onCreate={handleCreateKey}
                />
              </Card>
            )}
          </>
        )}
      </Tabs>

      <ToastContainer />
    </div>
  );
}
