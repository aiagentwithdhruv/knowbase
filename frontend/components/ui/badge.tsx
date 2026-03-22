import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type BadgeVariant =
  | "default"
  | "success"
  | "warning"
  | "error"
  | "info"
  | "processing"
  | "muted";

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: "bg-[#F3F6F8] text-[#111827] border border-[#E5E7EB]",
  success: "bg-[#ECFDF5] text-[#057642] border border-[#A7F3D0]",
  warning: "bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]",
  error: "bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]",
  info: "bg-[#EFF6FF] text-[#0A66C2] border border-[#BFDBFE]",
  processing: "bg-[#EFF6FF] text-[#0A66C2] border border-[#BFDBFE]",
  muted: "bg-[#F9FAFB] text-[#6B7280] border border-[#E5E7EB]",
};

export function Badge({ variant = "default", children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium",
        variantClasses[variant],
        className
      )}
    >
      {variant === "processing" && (
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#0A66C2] animate-pulse" />
      )}
      {children}
    </span>
  );
}

export function DocumentStatusBadge({ status }: { status: string }) {
  const map: Record<string, BadgeVariant> = {
    pending: "muted",
    processing: "processing",
    ready: "success",
    failed: "error",
  };
  const labels: Record<string, string> = {
    pending: "Queued",
    processing: "Processing",
    ready: "Ready",
    failed: "Failed",
  };
  return (
    <Badge variant={map[status] ?? "default"}>{labels[status] ?? status}</Badge>
  );
}

export function MeetingStatusBadge({ status }: { status: string }) {
  const map: Record<string, BadgeVariant> = {
    pending: "muted",
    transcribing: "processing",
    summarizing: "processing",
    ready: "success",
    failed: "error",
  };
  const labels: Record<string, string> = {
    pending: "Queued",
    transcribing: "Transcribing",
    summarizing: "Summarizing",
    ready: "Ready",
    failed: "Failed",
  };
  return (
    <Badge variant={map[status] ?? "default"}>{labels[status] ?? status}</Badge>
  );
}
