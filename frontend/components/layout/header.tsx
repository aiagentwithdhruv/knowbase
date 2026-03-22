import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface HeaderProps {
  left?: ReactNode;
  right?: ReactNode;
  className?: string;
}

export function Header({ left, right, className }: HeaderProps) {
  return (
    <header
      className={cn(
        "flex items-center justify-between px-6 h-14 bg-white border-b border-[#E5E7EB] shrink-0",
        className
      )}
    >
      <div className="flex items-center gap-3">{left}</div>
      <div className="flex items-center gap-2">{right}</div>
    </header>
  );
}
