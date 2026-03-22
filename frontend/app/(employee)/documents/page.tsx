"use client";

import { useEffect, useState } from "react";
import { FileText, FolderOpen } from "lucide-react";
import { DocumentCard } from "@/components/documents/document-card";
import { EmptyState } from "@/components/ui/empty-state";
import { CardSkeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { collectionsService } from "@/services/collections";
import { documentsService } from "@/services/documents";
import type { Collection, Document } from "@/types";

export default function DocumentsPage() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsLoading(true);
    Promise.all([
      collectionsService.list(),
      documentsService.list({ status: "ready" }),
    ])
      .then(([cols, docs]) => {
        setCollections(cols);
        setDocuments(docs.data);
      })
      .catch(() => setError("Failed to load documents"))
      .finally(() => setIsLoading(false));
  }, []);

  const filteredDocs = selectedCollection
    ? documents.filter((d) => d.collection_id === selectedCollection)
    : documents;

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="px-8 py-6 bg-white border-b border-[#E5E7EB]">
        <PageHeader
          title="Documents"
          description="Browse all knowledge base documents organized by collection"
        />

        {/* Collection filter pills */}
        <div className="flex flex-wrap gap-2 mt-4">
          <button
            onClick={() => setSelectedCollection(null)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
              !selectedCollection
                ? "bg-[#0A66C2] text-white"
                : "bg-white border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F6F8]"
            }`}
          >
            All collections
          </button>
          {collections.map((col) => (
            <button
              key={col.id}
              onClick={() =>
                setSelectedCollection(
                  selectedCollection === col.id ? null : col.id
                )
              }
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                selectedCollection === col.id
                  ? "bg-[#0A66C2] text-white"
                  : "bg-white border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F6F8]"
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
              {col.name}
              <Badge
                variant={selectedCollection === col.id ? "default" : "muted"}
                className="ml-0.5"
              >
                {col.document_count}
              </Badge>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 px-8 py-6">
        {error ? (
          <p className="text-sm text-[#B91C1C] text-center py-12">{error}</p>
        ) : isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 9 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : filteredDocs.length === 0 ? (
          <EmptyState
            icon={<FileText className="w-6 h-6" />}
            title="No documents found"
            description={
              selectedCollection
                ? "This collection has no documents yet."
                : "No documents have been added to the knowledge base yet."
            }
          />
        ) : (
          <>
            <p className="text-sm text-[#6B7280] mb-4">
              {filteredDocs.length} document{filteredDocs.length !== 1 ? "s" : ""}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDocs.map((doc) => (
                <DocumentCard key={doc.id} document={doc} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
