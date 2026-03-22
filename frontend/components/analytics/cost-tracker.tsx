import { DollarSign } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCost } from "@/lib/utils";

interface CostData {
  date: string;
  cost: number;
  tokens: number;
  queries: number;
}

interface CostTrackerProps {
  data: CostData[];
  totalCost: number;
}

export function CostTracker({ data, totalCost }: CostTrackerProps) {
  const maxCost = Math.max(...data.map((d) => d.cost), 0.001);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-[#6B7280]" aria-hidden="true" />
          <CardTitle>AI Cost Tracker</CardTitle>
        </div>
        <p className="text-2xl font-bold text-[#111827]">{formatCost(totalCost)}</p>
      </CardHeader>

      <div className="flex items-end gap-1 h-24" aria-label="Cost chart">
        {data.slice(-14).map((d, i) => {
          const heightPct = (d.cost / maxCost) * 100;
          return (
            <div
              key={i}
              className="flex-1 flex flex-col items-center gap-1 group"
            >
              <div className="w-full flex items-end" style={{ height: "80px" }}>
                <div
                  className="w-full bg-[#0A66C2] rounded-t opacity-70 group-hover:opacity-100 transition-opacity"
                  style={{ height: `${Math.max(heightPct, 2)}%` }}
                  title={`${d.date}: ${formatCost(d.cost)}`}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-3 pt-3 border-t border-[#E5E7EB]">
        {[
          {
            label: "Queries",
            value: data.reduce((a, d) => a + d.queries, 0).toLocaleString(),
          },
          {
            label: "Tokens used",
            value: `${(data.reduce((a, d) => a + d.tokens, 0) / 1000).toFixed(1)}K`,
          },
          {
            label: "Avg per query",
            value: formatCost(
              totalCost /
                Math.max(
                  data.reduce((a, d) => a + d.queries, 0),
                  1
                )
            ),
          },
        ].map(({ label, value }) => (
          <div key={label} className="text-center">
            <p className="text-xs text-[#6B7280]">{label}</p>
            <p className="text-sm font-semibold text-[#111827]">{value}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
