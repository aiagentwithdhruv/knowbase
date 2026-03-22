import { api } from "@/lib/api";
import type { AnalyticsDashboard } from "@/types";

export const analyticsService = {
  async getDashboard(): Promise<AnalyticsDashboard> {
    const res = await api.get<{ data: AnalyticsDashboard }>("/analytics/dashboard");
    return res.data;
  },

  async getCosts(period: "day" | "week" | "month" = "month"): Promise<
    Array<{ date: string; cost: number; tokens: number; queries: number }>
  > {
    const res = await api.get<{
      data: Array<{ date: string; cost: number; tokens: number; queries: number }>;
    }>("/analytics/costs", { params: { period } });
    return res.data;
  },

  async getSearchAnalytics(): Promise<{
    top_queries: Array<{ query: string; count: number }>;
    zero_result_queries: Array<{ query: string; count: number }>;
    avg_results_per_query: number;
  }> {
    const res = await api.get<{
      data: {
        top_queries: Array<{ query: string; count: number }>;
        zero_result_queries: Array<{ query: string; count: number }>;
        avg_results_per_query: number;
      };
    }>("/analytics/search");
    return res.data;
  },
};
