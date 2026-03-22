"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  FolderOpen,
  FileText,
  Users,
  Settings,
  Shield,
  BookOpen,
  MessageSquare,
  LogOut,
} from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Avatar } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/use-auth";

const navItems = [
  {
    href: "/admin/dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard className="w-4 h-4" />,
  },
  {
    href: "/admin/collections",
    label: "Collections",
    icon: <FolderOpen className="w-4 h-4" />,
  },
  {
    href: "/admin/documents",
    label: "Documents",
    icon: <FileText className="w-4 h-4" />,
  },
  {
    href: "/admin/users",
    label: "Users",
    icon: <Users className="w-4 h-4" />,
  },
  {
    href: "/admin/settings",
    label: "Settings",
    icon: <Settings className="w-4 h-4" />,
  },
  {
    href: "/admin/audit",
    label: "Audit Log",
    icon: <Shield className="w-4 h-4" />,
  },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <div className="flex h-screen bg-[#F3F6F8] overflow-hidden">
      <Sidebar
        items={navItems}
        header={
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-8 h-8 rounded-lg bg-[#0A66C2] flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4 text-white" aria-hidden="true" />
              </div>
              <span className="font-bold text-[#111827]">KnowBase</span>
            </div>
            <span className="text-xs text-[#6B7280] font-medium px-1">Admin Panel</span>
          </div>
        }
        footer={
          <div className="space-y-1">
            <Link
              href="/chat"
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#374151] hover:bg-[#F3F6F8] transition-colors"
            >
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
              Go to chat
            </Link>
            {user && (
              <div className="flex items-center gap-2.5 px-3 py-2 mt-2 border-t border-[#E5E7EB] pt-3">
                <Avatar name={user.display_name} src={user.avatar_url} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-[#111827] truncate">
                    {user.display_name}
                  </p>
                  <p className="text-xs text-[#9CA3AF] truncate capitalize">{user.role}</p>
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

      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}
