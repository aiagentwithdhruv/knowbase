"use client";

import { useEffect, useState } from "react";
import { Users, UserPlus } from "lucide-react";
import { UserTable } from "@/components/admin/user-table";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { TableRowSkeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { adminService } from "@/services/admin";
import { ROLES } from "@/lib/constants";
import type { User } from "@/types";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<User["role"]>("member");
  const [inviteName, setInviteName] = useState("");
  const [isInviting, setIsInviting] = useState(false);
  const [inviteError, setInviteError] = useState("");

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const res = await adminService.listUsers();
      setUsers(res.data);
    } catch {
      // silent
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleInvite = async () => {
    if (!inviteEmail.trim()) return;
    setIsInviting(true);
    setInviteError("");
    try {
      await adminService.inviteUser({
        email: inviteEmail.trim(),
        role: inviteRole,
        display_name: inviteName.trim() || undefined,
      });
      await fetchUsers();
      setIsInviteOpen(false);
      setInviteEmail("");
      setInviteName("");
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Failed to invite user");
    } finally {
      setIsInviting(false);
    }
  };

  const handleRoleChange = async (userId: string, role: User["role"]) => {
    await adminService.updateUserRole(userId, role);
    await fetchUsers();
  };

  const handleDeactivate = async (userId: string) => {
    if (!confirm("Deactivate this user? They will lose access immediately.")) return;
    await adminService.deactivateUser(userId);
    await fetchUsers();
  };

  return (
    <div className="px-8 py-6">
      <PageHeader
        title="User Management"
        description={`${users.length} team members in your organization`}
        action={
          <Button onClick={() => setIsInviteOpen(true)}>
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            Invite user
          </Button>
        }
      />

      <div className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
        {isLoading ? (
          <table className="w-full">
            <tbody>
              {Array.from({ length: 6 }).map((_, i) => (
                <TableRowSkeleton key={i} cols={5} />
              ))}
            </tbody>
          </table>
        ) : users.length === 0 ? (
          <EmptyState
            icon={<Users className="w-6 h-6" />}
            title="No users yet"
            description="Invite your first team member to get started."
            action={
              <Button onClick={() => setIsInviteOpen(true)}>
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                Invite user
              </Button>
            }
          />
        ) : (
          <UserTable
            users={users}
            onRoleChange={handleRoleChange}
            onDeactivate={handleDeactivate}
          />
        )}
      </div>

      {/* Invite modal */}
      <Modal
        isOpen={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
        title="Invite team member"
        description="They will receive an email invitation to join your workspace."
        size="sm"
      >
        <div className="space-y-4">
          <Input
            label="Full name (optional)"
            value={inviteName}
            onChange={(e) => setInviteName(e.target.value)}
            placeholder="Alice Johnson"
          />
          <Input
            label="Work email"
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="alice@company.com"
            required
          />
          <div>
            <label className="block text-sm font-medium text-[#111827] mb-1.5">
              Role
            </label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as User["role"])}
              className="w-full h-10 px-3 text-sm border border-[#D1D5DB] bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]"
            >
              {(["admin", "department_head", "member", "viewer"] as const).map((r) => (
                <option key={r} value={r}>{ROLES[r]}</option>
              ))}
            </select>
          </div>
          {inviteError && (
            <p className="text-sm text-[#B91C1C]">{inviteError}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="tertiary" onClick={() => setIsInviteOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleInvite} isLoading={isInviting}>
              Send invitation
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
