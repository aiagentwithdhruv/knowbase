"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  exact?: boolean;
}

interface SidebarProps {
  items: NavItem[];
  header?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function Sidebar({ items, header, footer, className }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "flex flex-col w-60 shrink-0 h-full bg-white border-r border-[#E5E7EB]",
        className
      )}
      aria-label="Sidebar navigation"
    >
      {header && (
        <div className="px-4 py-4 border-b border-[#E5E7EB]">{header}</div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-3">
        <ul className="flex flex-col gap-0.5" role="list">
          {items.map((item) => {
            const isActive = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-100",
                    isActive
                      ? "bg-[#EFF6FF] text-[#0A66C2]"
                      : "text-[#374151] hover:bg-[#F3F6F8] hover:text-[#111827]"
                  )}
                  aria-current={isActive ? "page" : undefined}
                >
                  <span className="w-4 h-4 shrink-0">{item.icon}</span>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {footer && (
        <div className="px-4 py-4 border-t border-[#E5E7EB]">{footer}</div>
      )}
    </aside>
  );
}
