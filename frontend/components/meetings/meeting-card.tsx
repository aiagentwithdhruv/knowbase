import Link from "next/link";
import { Video, Clock, Users, CheckSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate, formatDuration, formatRelativeDate } from "@/lib/utils";
import { MeetingStatusBadge } from "@/components/ui/badge";
import type { Meeting } from "@/types";

interface MeetingCardProps {
  meeting: Meeting;
  className?: string;
}

export function MeetingCard({ meeting, className }: MeetingCardProps) {
  return (
    <Link
      href={`/meetings/${meeting.id}`}
      className={cn(
        "block bg-white border border-[#E5E7EB] rounded-lg p-4 hover:border-[#0A66C2]/40 hover:bg-[#FAFBFE] transition-colors group",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] flex items-center justify-center shrink-0">
          <Video className="w-5 h-5 text-[#0A66C2]" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-2">
            <h3 className="text-sm font-semibold text-[#111827] group-hover:text-[#0A66C2] transition-colors truncate">
              {meeting.title}
            </h3>
            <MeetingStatusBadge status={meeting.status} />
          </div>

          {meeting.summary?.overview && (
            <p className="text-sm text-[#374151] line-clamp-2 leading-relaxed mb-2">
              {meeting.summary.overview}
            </p>
          )}

          <div className="flex items-center gap-3 flex-wrap">
            {meeting.duration_seconds && (
              <span className="flex items-center gap-1 text-xs text-[#6B7280]">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {formatDuration(meeting.duration_seconds)}
              </span>
            )}
            {meeting.participants && meeting.participants.length > 0 && (
              <span className="flex items-center gap-1 text-xs text-[#6B7280]">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                {meeting.participants.length} participants
              </span>
            )}
            {meeting.summary?.key_decisions && (
              <span className="flex items-center gap-1 text-xs text-[#6B7280]">
                <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                {meeting.summary.key_decisions.length} decisions
              </span>
            )}
            <span className="text-xs text-[#9CA3AF] ml-auto">
              {meeting.meeting_date
                ? formatDate(meeting.meeting_date)
                : formatRelativeDate(meeting.created_at)}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
