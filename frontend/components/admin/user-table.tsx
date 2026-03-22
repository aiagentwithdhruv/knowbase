"use client";

import { useState } from "react";
import { MoreVertical, ShieldCheck, UserX } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatRelativeDate } from "@/lib/utils";
import { ROLES } from "@/lib/constants";
import type { User } from "@/types";

interface UserTableProps {
  users: User[];
  onRoleChange?: (userId: string, role: User["role"]) => void;
  onDeactivate?: (userId: string) => void;
}

const roleBadgeVariant: Record<string, "info" | "success" | "muted" | "warning"> = {
  admin: "info",
  department_head: "success",
  member: "muted",
  viewer: "muted",
  api: "warning",
};

export function UserTable({ users, onRoleChange, onDeactivate }: UserTableProps) {
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  return (
    <div className="overflow-x-auto">
      <table className="w-full" aria-label="Users">
        <thead>
          <tr className="border-b border-[#E5E7EB]">
            {["User", "Role", "Last active", "Status", ""].map((col) => (
              <th
                key={col}
                className="px-4 py-3 text-left text-xs font-semibold text-[#6B7280] uppercase tracking-wide"
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr
              key={user.id}
              className="border-b border-[#F3F6F8] hover:bg-[#F9FAFB] transition-colors"
            >
              <td className="px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <Avatar name={user.display_name} src={user.avatar_url} size="sm" />
                  <div>
                    <p className="text-sm font-medium text-[#111827]">
                      {user.display_name}
                    </p>
                    <p className="text-xs text-[#6B7280]">{user.email}</p>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3">
                <Badge variant={roleBadgeVariant[user.role] ?? "muted"}>
                  {ROLES[user.role] ?? user.role}
                </Badge>
              </td>
              <td className="px-4 py-3 text-sm text-[#6B7280]">
                {user.last_seen_at ? formatRelativeDate(user.last_seen_at) : "Never"}
              </td>
              <td className="px-4 py-3">
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium ${
                    user.is_active ? "text-[#057642]" : "text-[#9CA3AF]"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      user.is_active ? "bg-[#057642]" : "bg-[#9CA3AF]"
                    }`}
                  />
                  {user.is_active ? "Active" : "Inactive"}
                </span>
              </td>
              <td className="px-4 py-3">
                {(onRoleChange || onDeactivate) && (
                  <div className="relative flex justify-end">
                    <button
                      onClick={() =>
                        setMenuOpen(menuOpen === user.id ? null : user.id)
                      }
                      className="p-1 rounded text-[#9CA3AF] hover:text-[#374151] hover:bg-[#F3F6F8] transition-colors"
                      aria-label={`Options for ${user.display_name}`}
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {menuOpen === user.id && (
                      <div className="absolute right-0 top-full mt-1 w-44 bg-white border border-[#E5E7EB] rounded-lg shadow-md z-10">
                        {onRoleChange && (
                          <>
                            <p className="px-3 pt-2 pb-1 text-xs font-semibold text-[#9CA3AF] uppercase tracking-wide">
                              Change role
                            </p>
                            {(["admin", "department_head", "member", "viewer"] as const).map(
                              (role) => (
                                <button
                                  key={role}
                                  onClick={() => {
                                    onRoleChange(user.id, role);
                                    setMenuOpen(null);
                                  }}
                                  disabled={user.role === role}
                                  className="flex items-center gap-2 w-full px-3 py-1.5 text-sm text-[#374151] hover:bg-[#F3F6F8] disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  {ROLES[role]}
                                </button>
                              )
                            )}
                          </>
                        )}
                        {onDeactivate && user.is_active && (
                          <button
                            onClick={() => {
                              onDeactivate(user.id);
                              setMenuOpen(null);
                            }}
                            className="flex items-center gap-2 w-full px-3 py-2 text-sm text-[#B91C1C] hover:bg-[#FEF2F2] border-t border-[#F3F6F8] mt-1"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            Deactivate
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
