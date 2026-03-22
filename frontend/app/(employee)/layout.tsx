"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  MessageSquare,
  Search,
  FileText,
  Video,
  BookOpen,
  Settings,
  LogOut,
  LayoutDashboard,
} from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Avatar } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/use-auth";

const navItems = [
  { href: "/chat", label: "Chat", icon: <MessageSquare className="w-4 h-4" /> },
  { href: "/search", label: "Search", icon: <Search className="w-4 h-4" /> },
  { href: "/documents", label: "Documents", icon: <FileText className="w-4 h-4" /> },
  { href: "/meetings", label: "Meetings", icon: <Video className="w-4 h-4" /> },
];

export default function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, logout, isAdmin } = useAuth();

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <div className="flex h-screen bg-[#F3F6F8] overflow-hidden">
      <Sidebar
        items={navItems}
        header={
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0A66C2] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4 text-white" aria-hidden="true" />
            </div>
            <span className="font-bold text-[#111827]">KnowBase</span>
          </div>
        }
        footer={
          <div className="space-y-1">
            {isAdmin && (
              <Link
                href="/admin/dashboard"
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#374151] hover:bg-[#F3F6F8] transition-colors"
              >
                <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                Admin panel
              </Link>
            )}
            <Link
              href="/settings"
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#374151] hover:bg-[#F3F6F8] transition-colors"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
              Settings
            </Link>
            {user && (
              <div className="flex items-center gap-2.5 px-3 py-2 mt-2 border-t border-[#E5E7EB] pt-3">
                <Avatar name={user.display_name} src={user.avatar_url} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-[#111827] truncate">
                    {user.display_name}
                  </p>
                  <p className="text-xs text-[#9CA3AF] truncate">{user.email}</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-1 rounded text-[#9CA3AF] hover:text-[#B91C1C] transition-colors"
                  aria-label="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        }
      />

      <main className="flex-1 overflow-hidden flex flex-col">
        {children}
      </main>
    </div>
  );
}
