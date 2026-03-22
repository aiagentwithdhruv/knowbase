"use client";

import { use, useEffect, useState } from "react";
import { ArrowLeft, Clock, Users, Calendar, AlertCircle } from "lucide-react";
import Link from "next/link";
import { meetingsService } from "@/services/meetings";
import { MeetingStatusBadge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs } from "@/components/ui/tabs";
import { SummaryCard } from "@/components/meetings/summary-card";
import { ActionItemList } from "@/components/meetings/action-item-list";
import { TranscriptViewer } from "@/components/meetings/transcript-viewer";
import { formatDate, formatDuration, formatRelativeDate } from "@/lib/utils";
import type { ActionItem, Meeting } from "@/types";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function MeetingDetailPage({ params }: PageProps) {
  const { id } = use(params);
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [actionItems, setActionItems] = useState<ActionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsLoading(true);
    Promise.all([
      meetingsService.get(id),
      meetingsService.getActionItems(id),
    ])
      .then(([m, items]) => {
        setMeeting(m);
        setActionItems(items);
      })
      .catch(() => setError("Failed to load meeting"))
      .finally(() => setIsLoading(false));
  }, [id]);

  const handleStatusChange = async (
    itemId: string,
    status: ActionItem["status"]
  ) => {
    await meetingsService.updateActionItem(id, itemId, status);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col h-full overflow-y-auto px-8 py-6">
        <Skeleton className="h-6 w-48 mb-6" />
        <Skeleton className="h-8 w-2/3 mb-2" />
        <Skeleton className="h-4 w-1/3 mb-8" />
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-lg" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  if (error || !meeting) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <AlertCircle className="w-8 h-8 text-[#B91C1C] mx-auto mb-2" />
          <p className="text-sm text-[#B91C1C]">{error || "Meeting not found"}</p>
          <Link href="/meetings" className="text-sm text-[#0A66C2] mt-2 inline-block hover:underline">
            Back to meetings
          </Link>
        </div>
      </div>
    );
  }

  const tabs = [
    {
      id: "summary",
      label: "Summary",
      count: meeting.summary ? undefined : 0,
    },
    {
      id: "action-items",
      label: "Action items",
      count: actionItems.filter((i) => i.status !== "completed").length,
    },
    {
      id: "transcript",
      label: "Transcript",
    },
  ];

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Header */}
      <div className="px-8 py-6 bg-white border-b border-[#E5E7EB]">
        <Link
          href="/meetings"
          className="flex items-center gap-1.5 text-sm text-[#6B7280] hover:text-[#0A66C2] transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to meetings
        </Link>

        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-[#111827] mb-2">
              {meeting.title}
            </h1>
            <div className="flex items-center gap-4 flex-wrap">
              <MeetingStatusBadge status={meeting.status} />
              {meeting.duration_seconds && (
                <span className="flex items-center gap-1.5 text-sm text-[#6B7280]">
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  {formatDuration(meeting.duration_seconds)}
                </span>
              )}
              {meeting.participants && meeting.participants.length > 0 && (
                <span className="flex items-center gap-1.5 text-sm text-[#6B7280]">
                  <Users className="w-4 h-4" aria-hidden="true" />
                  {meeting.participants.join(", ")}
                </span>
              )}
              {meeting.meeting_date && (
                <span className="flex items-center gap-1.5 text-sm text-[#6B7280]">
                  <Calendar className="w-4 h-4" aria-hidden="true" />
                  {formatDate(meeting.meeting_date)}
                </span>
              )}
              <span className="text-sm text-[#9CA3AF]">
                Uploaded {formatRelativeDate(meeting.created_at)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex-1 px-8 py-6">
        {meeting.status === "pending" || meeting.status === "transcribing" || meeting.status === "summarizing" ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] flex items-center justify-center mb-4">
              <svg className="animate-spin w-5 h-5 text-[#0A66C2]" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
            <p className="text-base font-semibold text-[#111827]">
              {meeting.status === "transcribing" ? "Transcribing audio…" : "Generating summary…"}
            </p>
            <p className="text-sm text-[#6B7280] mt-1">
              This usually takes 1-5 minutes depending on recording length
            </p>
          </div>
        ) : meeting.status === "failed" ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <AlertCircle className="w-8 h-8 text-[#B91C1C] mb-3" />
            <p className="text-base font-semibold text-[#111827]">Processing failed</p>
            <p className="text-sm text-[#B91C1C] mt-1">{meeting.error_message}</p>
          </div>
        ) : (
          <Tabs tabs={tabs} defaultTab="summary">
            {(activeTab) => (
              <>
                {activeTab === "summary" && meeting.summary && (
                  <SummaryCard summary={meeting.summary} />
                )}
                {activeTab === "summary" && !meeting.summary && (
                  <p className="text-sm text-[#6B7280]">No summary available.</p>
                )}
                {activeTab === "action-items" && (
                  <ActionItemList
                    items={actionItems}
                    onStatusChange={handleStatusChange}
                  />
                )}
                {activeTab === "transcript" && (
                  meeting.transcript ? (
                    <TranscriptViewer transcript={meeting.transcript} />
                  ) : (
                    <p className="text-sm text-[#6B7280]">
                      Transcript not available.
                    </p>
                  )
                )}
              </>
            )}
          </Tabs>
        )}
      </div>
    </div>
  );
}
