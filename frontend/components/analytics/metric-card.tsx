import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface MetricCardProps {
  label: string;
  value: string | number;
  change?: number;
  icon?: ReactNode;
  suffix?: string;
  className?: string;
}

export function MetricCard({
  label,
  value,
  change,
  icon,
  suffix,
  className,
}: MetricCardProps) {
  const isPositive = change !== undefined && change >= 0;

  return (
    <div
      className={cn(
        "bg-white border border-[#E5E7EB] rounded-lg p-5",
        className
      )}
    >
      <div className="flex items-start justify-between mb-3">
        <p className="text-sm font-medium text-[#6B7280]">{label}</p>
        {icon && (
          <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] flex items-center justify-center text-[#0A66C2]">
            {icon}
          </div>
        )}
      </div>

      <div className="flex items-end gap-1.5">
        <p className="text-3xl font-bold text-[#111827] leading-none">
          {value}
        </p>
        {suffix && <span className="text-sm text-[#6B7280] mb-0.5">{suffix}</span>}
      </div>

      {change !== undefined && (
        <p
          className={cn(
            "text-xs font-medium mt-2",
            isPositive ? "text-[#057642]" : "text-[#B91C1C]"
          )}
        >
          {isPositive ? "+" : ""}
          {change}% vs last period
        </p>
      )}
    </div>
  );
}
