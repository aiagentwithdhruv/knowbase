"use client";

import { useState, useCallback, type ReactNode } from "react";
import { CheckCircle, XCircle, AlertTriangle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastType = "success" | "error" | "warning" | "info";

interface Toast {
  id: string;
  type: ToastType;
  message: string;
}

interface ToastItemProps {
  toast: Toast;
  onDismiss: (id: string) => void;
}

const icons: Record<ToastType, ReactNode> = {
  success: <CheckCircle className="w-4 h-4 text-[#057642]" />,
  error: <XCircle className="w-4 h-4 text-[#B91C1C]" />,
  warning: <AlertTriangle className="w-4 h-4 text-[#B45309]" />,
  info: <Info className="w-4 h-4 text-[#0A66C2]" />,
};

const typeClasses: Record<ToastType, string> = {
  success: "border-l-[#057642]",
  error: "border-l-[#B91C1C]",
  warning: "border-l-[#B45309]",
  info: "border-l-[#0A66C2]",
};

function ToastItem({ toast, onDismiss }: ToastItemProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 bg-white border border-[#E5E7EB] border-l-4 rounded-lg px-4 py-3 shadow-sm min-w-[280px] max-w-sm",
        typeClasses[toast.type]
      )}
      role="alert"
    >
      <div className="shrink-0">{icons[toast.type]}</div>
      <p className="flex-1 text-sm text-[#111827]">{toast.message}</p>
      <button
        onClick={() => onDismiss(toast.id)}
        className="shrink-0 text-[#6B7280] hover:text-[#111827] transition-colors"
        aria-label="Dismiss notification"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

interface UseToastReturn {
  toasts: Toast[];
  toast: {
    success: (message: string) => void;
    error: (message: string) => void;
    warning: (message: string) => void;
    info: (message: string) => void;
  };
  dismiss: (id: string) => void;
  ToastContainer: () => ReactNode;
}

export function useToast(): UseToastReturn {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((type: ToastType, message: string) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const ToastContainer = useCallback(
    () => (
      <div
        className="fixed bottom-4 right-4 flex flex-col gap-2 z-[60]"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    ),
    [toasts, dismiss]
  );

  return {
    toasts,
    toast: {
      success: (m) => addToast("success", m),
      error: (m) => addToast("error", m),
      warning: (m) => addToast("warning", m),
      info: (m) => addToast("info", m),
    },
    dismiss,
    ToastContainer,
  };
}
