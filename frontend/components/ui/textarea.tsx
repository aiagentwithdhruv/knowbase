import { cn } from "@/lib/utils";
import type { TextareaHTMLAttributes } from "react";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Textarea({ label, error, hint, className, id, ...props }: TextareaProps) {
  const textareaId = id || label?.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={textareaId}
          className="block text-sm font-medium text-[#111827] mb-1.5"
        >
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        className={cn(
          "w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2.5 text-sm text-[#111827] placeholder:text-[#9CA3AF]",
          "focus:outline-none focus:ring-2 focus:ring-[#0A66C2] focus:border-transparent",
          "disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-[#F3F6F8]",
          "resize-none transition-colors duration-150",
          error && "border-[#B91C1C] focus:ring-[#B91C1C]",
          className
        )}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-[#B91C1C]">{error}</p>}
      {hint && !error && <p className="mt-1 text-xs text-[#6B7280]">{hint}</p>}
    </div>
  );
}
