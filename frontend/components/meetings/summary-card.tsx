import { Lightbulb, CheckSquare, Tag, ArrowRight } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import type { MeetingSummary } from "@/types";

interface SummaryCardProps {
  summary: MeetingSummary;
}

export function SummaryCard({ summary }: SummaryCardProps) {
  return (
    <div className="space-y-4">
      {/* Overview */}
      {summary.overview && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
              <CardTitle>Meeting Overview</CardTitle>
            </div>
          </CardHeader>
          <p className="text-sm text-[#374151] leading-relaxed">{summary.overview}</p>
        </Card>
      )}

      {/* Key Decisions */}
      {summary.key_decisions?.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-[#0A66C2]" aria-hidden="true" />
              <CardTitle>Key Decisions</CardTitle>
            </div>
          </CardHeader>
          <ul className="space-y-2" role="list">
            {summary.key_decisions.map((decision, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#EFF6FF] text-[#0A66C2] text-xs flex items-center justify-center shrink-0 mt-0.5 font-semibold">
                  {i + 1}
                </span>
                <p className="text-sm text-[#374151] leading-relaxed">{decision}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Topics */}
      {summary.topics_discussed?.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-[#6B7280]" aria-hidden="true" />
              <CardTitle>Topics Discussed</CardTitle>
            </div>
          </CardHeader>
          <div className="flex flex-wrap gap-2">
            {summary.topics_discussed.map((topic, i) => (
              <span
                key={i}
                className="px-2.5 py-1 bg-[#F3F6F8] border border-[#E5E7EB] rounded-full text-xs text-[#374151]"
              >
                {topic}
              </span>
            ))}
          </div>
        </Card>
      )}

      {/* Next Steps */}
      {summary.next_steps?.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ArrowRight className="w-4 h-4 text-[#057642]" aria-hidden="true" />
              <CardTitle>Next Steps</CardTitle>
            </div>
          </CardHeader>
          <ul className="space-y-2" role="list">
            {summary.next_steps.map((step, i) => (
              <li key={i} className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-[#057642] mt-2 shrink-0" />
                <p className="text-sm text-[#374151] leading-relaxed">{step}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
