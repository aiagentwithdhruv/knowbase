"use client";

import { useEffect, useState } from "react";
import {
  MessageSquare,
  FileText,
  Video,
  Users,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";
import { MetricCard } from "@/components/analytics/metric-card";
import { CostTracker } from "@/components/analytics/cost-tracker";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { analyticsService } from "@/services/analytics";
import { formatNumber } from "@/lib/utils";
import type { AnalyticsDashboard } from "@/types";

export default function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState<AnalyticsDashboard | null>(null);
  const [costData, setCostData] = useState<
    Array<{ date: string; cost: number; tokens: number; queries: number }>
  >([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      analyticsService.getDashboard(),
      analyticsService.getCosts("month"),
    ])
      .then(([dash, costs]) => {
        setDashboard(dash);
        setCostData(costs);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="px-8 py-6">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-4 w-64 mb-8" />
        <div className="grid grid-cols-4 gap-4 mb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Skeleton className="h-64 col-span-2 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="px-8 py-6">
      <PageHeader
        title="Analytics Dashboard"
        description="Organization-wide knowledge usage, AI costs, and adoption metrics"
      />

      {/* Metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MetricCard
          label="Total queries"
          value={formatNumber(dashboard?.total_queries ?? 0)}
          icon={<MessageSquare className="w-4 h-4" />}
        />
        <MetricCard
          label="Documents"
          value={formatNumber(dashboard?.total_documents ?? 0)}
          icon={<FileText className="w-4 h-4" />}
        />
        <MetricCard
          label="Meetings processed"
          value={formatNumber(dashboard?.total_meetings ?? 0)}
          icon={<Video className="w-4 h-4" />}
        />
        <MetricCard
          label="Active users today"
          value={formatNumber(dashboard?.active_users_today ?? 0)}
          icon={<Users className="w-4 h-4" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {/* Top queries */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#0A66C2]" aria-hidden="true" />
              <CardTitle>Top queries this month</CardTitle>
            </div>
          </CardHeader>
          <div className="space-y-2">
            {(dashboard?.top_queries ?? []).slice(0, 8).map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="w-5 text-xs font-semibold text-[#9CA3AF] shrink-0">
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[#374151] truncate">{item.query}</p>
                  <div className="h-1.5 bg-[#E5E7EB] rounded-full mt-1 overflow-hidden">
                    <div
                      className="h-full bg-[#0A66C2] rounded-full"
                      style={{
                        width: `${
                          ((item.count /
                            (dashboard?.top_queries[0]?.count || 1)) *
                            100)
                        }%`,
                      }}
                    />
                  </div>
                </div>
                <span className="text-xs text-[#6B7280] shrink-0 font-medium">
                  {item.count}
                </span>
              </div>
            ))}
            {(!dashboard?.top_queries || dashboard.top_queries.length === 0) && (
              <p className="text-sm text-[#6B7280] text-center py-4">
                No queries yet
              </p>
            )}
          </div>
        </Card>

        {/* Cost tracker */}
        <CostTracker
          data={costData}
          totalCost={dashboard?.total_cost_usd ?? 0}
        />
      </div>

      {/* Knowledge gaps */}
      {(dashboard?.knowledge_gaps ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
              <CardTitle>Knowledge gaps</CardTitle>
            </div>
            <p className="text-xs text-[#6B7280]">
              Frequent queries with no good answers — consider adding documents
            </p>
          </CardHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(dashboard?.knowledge_gaps ?? []).slice(0, 6).map((gap, i) => (
              <div
                key={i}
                className="flex items-center gap-2 p-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-lg"
              >
                <AlertTriangle
                  className="w-4 h-4 text-[#B45309] shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm text-[#374151] truncate">{gap.query}</p>
                  <p className="text-xs text-[#B45309]">{gap.count} unanswered</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
