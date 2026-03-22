"use client";

import { useState } from "react";
import { Video, Upload } from "lucide-react";
import { MeetingCard } from "@/components/meetings/meeting-card";
import { EmptyState } from "@/components/ui/empty-state";
import { CardSkeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { useMeetings } from "@/hooks/use-meetings";
import { SUPPORTED_MEETING_TYPES, MAX_MEETING_SIZE_BYTES } from "@/lib/constants";
import { formatBytes } from "@/lib/utils";

export default function MeetingsPage() {
  const { meetings, isLoading, error, uploadMeeting } = useMeetings();
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const handleUpload = async () => {
    if (!file || !title.trim()) return;
    setIsUploading(true);
    setUploadError("");
    try {
      await uploadMeeting(file, title.trim(), date || undefined);
      setIsUploadOpen(false);
      setFile(null);
      setTitle("");
      setDate("");
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > MAX_MEETING_SIZE_BYTES) {
      setUploadError(`File too large. Max ${formatBytes(MAX_MEETING_SIZE_BYTES)}`);
      return;
    }
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
    setUploadError("");
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="px-8 py-6 bg-white border-b border-[#E5E7EB]">
        <PageHeader
          title="Meeting Intelligence"
          description="Transcribed and summarized meeting recordings with extracted action items"
          action={
            <Button onClick={() => setIsUploadOpen(true)}>
              <Upload className="w-4 h-4" aria-hidden="true" />
              Upload recording
            </Button>
          }
        />
      </div>

      <div className="flex-1 px-8 py-6">
        {error ? (
          <p className="text-sm text-[#B91C1C] text-center py-12">{error}</p>
        ) : isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => <CardSkeleton key={i} />)}
          </div>
        ) : meetings.length === 0 ? (
          <EmptyState
            icon={<Video className="w-6 h-6" />}
            title="No meeting recordings yet"
            description="Upload meeting recordings to get AI-generated summaries, action items, and searchable transcripts."
            action={
              <Button onClick={() => setIsUploadOpen(true)}>
                <Upload className="w-4 h-4" aria-hidden="true" />
                Upload first recording
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {meetings.map((meeting) => (
              <MeetingCard key={meeting.id} meeting={meeting} />
            ))}
          </div>
        )}
      </div>

      {/* Upload modal */}
      <Modal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        title="Upload meeting recording"
        description="Supports MP4, MP3, WAV, WebM files up to 500 MB"
      >
        <div className="space-y-4">
          {/* File picker */}
          <div>
            <label className="block text-sm font-medium text-[#111827] mb-1.5">
              Recording file
            </label>
            <label className="flex items-center gap-3 p-3 border-2 border-dashed border-[#D1D5DB] rounded-xl cursor-pointer hover:border-[#0A66C2] hover:bg-[#F9FAFB] transition-colors">
              <Video className="w-5 h-5 text-[#6B7280] shrink-0" aria-hidden="true" />
              <span className="text-sm text-[#6B7280]">
                {file ? file.name : "Click to select recording…"}
              </span>
              <input
                type="file"
                accept="video/mp4,audio/mpeg,audio/wav,audio/webm,video/webm"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Select meeting recording file"
              />
            </label>
          </div>

          <Input
            label="Meeting title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Q1 Planning Meeting"
            required
          />

          <Input
            label="Meeting date (optional)"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />

          {uploadError && (
            <p className="text-sm text-[#B91C1C]">{uploadError}</p>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="tertiary" onClick={() => setIsUploadOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              isLoading={isUploading}
              disabled={!file || !title.trim()}
            >
              Upload & transcribe
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
