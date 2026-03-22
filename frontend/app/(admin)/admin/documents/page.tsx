"use client";

import { useEffect, useState } from "react";
import { FileText, Plus, RefreshCw } from "lucide-react";
import { DocumentCard } from "@/components/documents/document-card";
import { DocumentUploader } from "@/components/documents/document-uploader";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/badge";
import { useDocuments } from "@/hooks/use-documents";
import { collectionsService } from "@/services/collections";
import { documentsService } from "@/services/documents";
import type { Collection } from "@/types";

type StatusFilter = "all" | "pending" | "processing" | "ready" | "failed";

export default function AdminDocumentsPage() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selectedCollection, setSelectedCollection] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const { documents, total, isLoading, refresh, uploadDocument, deleteDocument } =
    useDocuments({
      collectionId: selectedCollection || undefined,
      status: statusFilter === "all" ? undefined : statusFilter,
    });

  useEffect(() => {
    collectionsService.list().then(setCollections).catch(() => {});
  }, []);

  const handleReprocess = async (id: string) => {
    await documentsService.reprocess(id);
    refresh();
  };

  const statusTabs: StatusFilter[] = ["all", "pending", "processing", "ready", "failed"];

  return (
    <div className="px-8 py-6">
      <PageHeader
        title="Document Management"
        description="Upload, monitor ingestion status, and manage the knowledge base"
        action={
          <Button onClick={() => setIsUploadOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Upload documents
          </Button>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div>
          <select
            value={selectedCollection}
            onChange={(e) => setSelectedCollection(e.target.value)}
            className="h-9 px-3 text-sm border border-[#D1D5DB] bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A66C2]"
            aria-label="Filter by collection"
          >
            <option value="">All collections</option>
            {collections.map((col) => (
              <option key={col.id} value={col.id}>{col.name}</option>
            ))}
          </select>
        </div>

        <div className="flex gap-1">
          {statusTabs.map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors ${
                statusFilter === s
                  ? "bg-[#0A66C2] text-white"
                  : "bg-white border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F6F8]"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <button
          onClick={refresh}
          className="ml-auto flex items-center gap-1.5 h-9 px-3 text-sm bg-white border border-[#E5E7EB] rounded-lg text-[#374151] hover:bg-[#F3F6F8] transition-colors"
          aria-label="Refresh document list"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          Refresh
        </button>
      </div>

      {/* Stats bar */}
      <div className="text-sm text-[#6B7280] mb-4">
        {total} document{total !== 1 ? "s" : ""}
      </div>

      {/* Document list */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      ) : documents.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-6 h-6" />}
          title="No documents found"
          description={
            statusFilter !== "all"
              ? `No ${statusFilter} documents.`
              : "Upload documents to build your knowledge base."
          }
          action={
            statusFilter === "all" ? (
              <Button onClick={() => setIsUploadOpen(true)}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                Upload documents
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {documents.map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              onDelete={deleteDocument}
              onReprocess={handleReprocess}
            />
          ))}
        </div>
      )}

      {/* Upload modal */}
      <Modal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        title="Upload documents"
        description="Drag and drop PDF, DOCX, or TXT files"
        size="lg"
      >
        <DocumentUploader
          collectionId={selectedCollection || (collections[0]?.id ?? "")}
          onUpload={uploadDocument}
          onClose={() => {
            setIsUploadOpen(false);
            refresh();
          }}
        />
      </Modal>
    </div>
  );
}
