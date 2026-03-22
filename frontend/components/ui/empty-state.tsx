import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center py-16 px-4",
        className
      )}
    >
      <div className="w-12 h-12 rounded-xl bg-[#F3F6F8] flex items-center justify-center text-[#6B7280] mb-4">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[#111827] mb-1">{title}</h3>
      {description && (
        <p className="text-sm text-[#6B7280] max-w-sm mb-4">{description}</p>
      )}
      {action}
    </div>
  );
}
