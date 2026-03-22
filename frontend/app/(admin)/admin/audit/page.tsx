"use client";

import { useEffect, useState } from "react";
import { Shield, Download, Filter } from "lucide-react";
import { AuditTable } from "@/components/admin/audit-table";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { auditService } from "@/services/audit";
import type { AuditLog } from "@/types";

const EVENT_TYPES = [
  "all",
  "document.uploaded",
  "document.deleted",
  "search.performed",
  "chat.message_sent",
  "meeting.uploaded",
  "user.invited",
  "user.role_changed",
  "collection.created",
  "api_key.created",
  "config.updated",
];

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [eventType, setEventType] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const res = await auditService.getLogs({
        event_type: eventType === "all" ? undefined : eventType,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page,
        page_size: 50,
      });
      setLogs(res.data);
      setTotal(res.total);
    } catch {
      // silent
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, eventType, dateFrom, dateTo]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const blob = await auditService.exportLogs("csv");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `audit-log-${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="px-8 py-6">
      <PageHeader
        title="Audit Log"
        description={`${total.toLocaleString()} events recorded`}
        action={
          <Button
            variant="secondary"
            onClick={handleExport}
            isLoading={isExporting}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export CSV
          </Button>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-5 p-4 bg-white border border-[#E5E7EB] rounded-lg">
        <Filter className="w-4 h-4 text-[#6B7280] shrink-0" aria-hidden="true" />
        <div>
          <select
            value={eventType}
            onChange={(e) => {
              setEventType(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 text-sm border border-[#D1D5DB] bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]"
            aria-label="Filter by event type"
          >
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t === "all" ? "All events" : t}
              </option>
            ))}
          </select>
        </div>
        <Input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="w-auto"
          aria-label="From date"
        />
        <span className="text-[#6B7280] text-sm">to</span>
        <Input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="w-auto"
          aria-label="To date"
        />
        {(eventType !== "all" || dateFrom || dateTo) && (
          <button
            onClick={() => {
              setEventType("all");
              setDateFrom("");
              setDateTo("");
              setPage(1);
            }}
            className="text-sm text-[#6B7280] hover:text-[#B91C1C] transition-colors"
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
        {!isLoading && logs.length === 0 ? (
          <EmptyState
            icon={<Shield className="w-6 h-6" />}
            title="No audit events found"
            description="Events will appear here as users interact with the system."
          />
        ) : (
          <AuditTable logs={logs} isLoading={isLoading} />
        )}
      </div>

      {/* Pagination */}
      {total > 50 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-[#6B7280]">
            Showing {Math.min((page - 1) * 50 + 1, total)}–{Math.min(page * 50, total)} of {total.toLocaleString()}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page * 50 >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
