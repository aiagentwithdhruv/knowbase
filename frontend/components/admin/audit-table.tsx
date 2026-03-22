import { formatDate, truncate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { TableRowSkeleton } from "@/components/ui/skeleton";
import type { AuditLog } from "@/types";

interface AuditTableProps {
  logs: AuditLog[];
  isLoading?: boolean;
}

const eventColors: Record<string, "info" | "error" | "warning" | "success" | "muted"> = {
  "document.uploaded": "success",
  "document.deleted": "error",
  "search.performed": "info",
  "chat.message_sent": "info",
  "meeting.uploaded": "success",
  "user.invited": "success",
  "user.role_changed": "warning",
  "collection.created": "success",
  "collection.deleted": "error",
  "api_key.created": "warning",
  "api_key.revoked": "error",
  "config.updated": "warning",
};

export function AuditTable({ logs, isLoading = false }: AuditTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" aria-label="Audit log">
        <thead>
          <tr className="border-b border-[#E5E7EB]">
            {["Event", "User", "Resource", "IP Address", "Time"].map((col) => (
              <th
                key={col}
                className="px-4 py-3 text-left text-xs font-semibold text-[#6B7280] uppercase tracking-wide whitespace-nowrap"
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            Array.from({ length: 8 }).map((_, i) => (
              <TableRowSkeleton key={i} cols={5} />
            ))
          ) : (
            logs.map((log) => (
              <tr
                key={log.id}
                className="border-b border-[#F3F6F8] hover:bg-[#F9FAFB] transition-colors"
              >
                <td className="px-4 py-3">
                  <Badge variant={eventColors[log.event_type] ?? "muted"}>
                    {log.event_type}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <p className="text-[#111827]">{log.user_email || log.user_id}</p>
                </td>
                <td className="px-4 py-3 text-[#6B7280]">
                  {log.resource_type && log.resource_id
                    ? `${log.resource_type}: ${truncate(log.resource_id, 16)}`
                    : log.resource_type || "—"}
                </td>
                <td className="px-4 py-3 text-[#6B7280] font-mono text-xs">
                  {log.ip_address || "—"}
                </td>
                <td className="px-4 py-3 text-[#6B7280] whitespace-nowrap">
                  {formatDate(log.created_at, "MMM d, HH:mm")}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
