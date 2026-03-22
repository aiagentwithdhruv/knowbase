import { CheckCircle, XCircle, Clock, Loader2 } from "lucide-react";
import type { DocumentStatus } from "@/types";

interface IngestionStatusProps {
  status: DocumentStatus;
  progress?: number;
  errorMessage?: string;
}

export function IngestionStatus({
  status,
  progress,
  errorMessage,
}: IngestionStatusProps) {
  const stages = [
    { key: "pending", label: "Queued" },
    { key: "processing", label: "Processing" },
    { key: "ready", label: "Ready" },
  ] as const;

  const currentIndex =
    status === "failed"
      ? stages.findIndex((s) => s.key === "processing")
      : stages.findIndex((s) => s.key === status);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        {stages.map((stage, i) => {
          const isPast = i < currentIndex;
          const isCurrent = i === currentIndex;
          const isFuture = i > currentIndex;

          return (
            <div key={stage.key} className="flex items-center gap-1">
              <div className="flex flex-col items-center gap-1">
                <div className="w-6 h-6 flex items-center justify-center">
                  {isPast || status === "ready" ? (
                    <CheckCircle className="w-5 h-5 text-[#057642]" />
                  ) : isCurrent && status === "failed" ? (
                    <XCircle className="w-5 h-5 text-[#B91C1C]" />
                  ) : isCurrent ? (
                    <Loader2 className="w-5 h-5 text-[#0A66C2] animate-spin" />
                  ) : (
                    <Clock className="w-5 h-5 text-[#D1D5DB]" />
                  )}
                </div>
                <span
                  className={`text-xs ${
                    isPast || status === "ready"
                      ? "text-[#057642]"
                      : isCurrent
                      ? status === "failed"
                        ? "text-[#B91C1C]"
                        : "text-[#0A66C2]"
                      : "text-[#D1D5DB]"
                  }`}
                >
                  {stage.label}
                </span>
              </div>
              {i < stages.length - 1 && (
                <div
                  className={`h-0.5 flex-1 mx-2 mb-4 ${
                    isPast || status === "ready" ? "bg-[#057642]" : "bg-[#E5E7EB]"
                  }`}
                  style={{ width: "40px" }}
                />
              )}
            </div>
          );
        })}
      </div>

      {status === "processing" && progress !== undefined && (
        <div className="mt-2">
          <div className="flex justify-between text-xs text-[#6B7280] mb-1">
            <span>Processing…</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 bg-[#E5E7EB] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0A66C2] rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {status === "failed" && errorMessage && (
        <p className="mt-2 text-xs text-[#B91C1C]">{errorMessage}</p>
      )}
    </div>
  );
}
