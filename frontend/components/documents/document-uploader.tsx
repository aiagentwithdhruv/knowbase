"use client";

import { useCallback, useRef, useState } from "react";
import { Upload, X, FileText, CheckCircle, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/lib/utils";
import { SUPPORTED_FILE_EXTENSIONS, MAX_FILE_SIZE_BYTES } from "@/lib/constants";
import { Button } from "@/components/ui/button";

interface FileWithStatus {
  file: File;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
}

interface DocumentUploaderProps {
  collectionId: string;
  onUpload: (file: File, collectionId: string, title?: string) => Promise<unknown>;
  onClose?: () => void;
}

export function DocumentUploader({
  collectionId,
  onUpload,
  onClose,
}: DocumentUploaderProps) {
  const [files, setFiles] = useState<FileWithStatus[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback((newFiles: FileList | File[]) => {
    const arr = Array.from(newFiles);
    const valid = arr.filter((f) => {
      const ext = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
      return SUPPORTED_FILE_EXTENSIONS.includes(ext) && f.size <= MAX_FILE_SIZE_BYTES;
    });
    setFiles((prev) => [
      ...prev,
      ...valid.map((f) => ({ file: f, status: "pending" as const })),
    ]);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      addFiles(e.dataTransfer.files);
    },
    [addFiles]
  );

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUploadAll = async () => {
    setIsUploading(true);
    for (let i = 0; i < files.length; i++) {
      if (files[i].status !== "pending") continue;
      setFiles((prev) =>
        prev.map((f, idx) => (idx === i ? { ...f, status: "uploading" } : f))
      );
      try {
        await onUpload(files[i].file, collectionId);
        setFiles((prev) =>
          prev.map((f, idx) => (idx === i ? { ...f, status: "done" } : f))
        );
      } catch (err) {
        setFiles((prev) =>
          prev.map((f, idx) =>
            idx === i
              ? {
                  ...f,
                  status: "error",
                  error: err instanceof Error ? err.message : "Upload failed",
                }
              : f
          )
        );
      }
    }
    setIsUploading(false);
  };

  const pendingCount = files.filter((f) => f.status === "pending").length;

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors",
          isDragging
            ? "border-[#0A66C2] bg-[#EFF6FF]"
            : "border-[#D1D5DB] hover:border-[#0A66C2] hover:bg-[#F9FAFB]"
        )}
        role="button"
        tabIndex={0}
        aria-label="Upload documents by clicking or dragging files here"
        onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.txt"
          className="hidden"
          onChange={(e) => e.target.files && addFiles(e.target.files)}
          aria-hidden="true"
        />
        <Upload
          className="w-8 h-8 text-[#6B7280] mx-auto mb-3"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-[#111827] mb-1">
          Drop files here or click to browse
        </p>
        <p className="text-xs text-[#6B7280]">
          Supports PDF, DOCX, TXT · Max {formatBytes(MAX_FILE_SIZE_BYTES)} per file
        </p>
      </div>

      {/* File list */}
      {files.length > 0 && (
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {files.map((fw, i) => (
            <div
              key={`${fw.file.name}-${i}`}
              className="flex items-center gap-2 px-3 py-2 bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg"
            >
              <FileText className="w-4 h-4 text-[#6B7280] shrink-0" aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-[#111827] truncate">{fw.file.name}</p>
                <p className="text-xs text-[#9CA3AF]">{formatBytes(fw.file.size)}</p>
              </div>
              {fw.status === "pending" && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFile(i);
                  }}
                  className="p-1 text-[#9CA3AF] hover:text-[#B91C1C] transition-colors"
                  aria-label={`Remove ${fw.file.name}`}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              {fw.status === "uploading" && (
                <svg className="animate-spin w-4 h-4 text-[#0A66C2] shrink-0" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              )}
              {fw.status === "done" && (
                <CheckCircle className="w-4 h-4 text-[#057642] shrink-0" aria-label="Uploaded" />
              )}
              {fw.status === "error" && (
                <span title={fw.error}>
                  <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0" aria-label={fw.error} />
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-end gap-2">
        {onClose && (
          <Button variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
        )}
        <Button
          onClick={handleUploadAll}
          isLoading={isUploading}
          disabled={pendingCount === 0}
        >
          Upload {pendingCount > 0 ? `${pendingCount} file${pendingCount > 1 ? "s" : ""}` : ""}
        </Button>
      </div>
    </div>
  );
}
