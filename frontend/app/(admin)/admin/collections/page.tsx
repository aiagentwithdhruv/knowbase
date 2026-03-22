"use client";

import { useEffect, useState } from "react";
import { FolderOpen, Plus } from "lucide-react";
import { CollectionCard } from "@/components/collections/collection-card";
import { CollectionForm } from "@/components/collections/collection-form";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CardSkeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { collectionsService } from "@/services/collections";
import type { Collection } from "@/types";

export default function AdminCollectionsPage() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fetchCollections = async () => {
    setIsLoading(true);
    try {
      const data = await collectionsService.list();
      setCollections(data);
    } catch {
      // handled in render
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCollections();
  }, []);

  const handleCreate = async (data: Parameters<typeof collectionsService.create>[0]) => {
    setIsSaving(true);
    try {
      await collectionsService.create(data);
      await fetchCollections();
      setIsCreateOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdate = async (data: Parameters<typeof collectionsService.create>[0]) => {
    if (!editingCollection) return;
    setIsSaving(true);
    try {
      await collectionsService.update(editingCollection.id, data);
      await fetchCollections();
      setEditingCollection(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this collection? Documents will not be deleted.")) return;
    await collectionsService.delete(id);
    await fetchCollections();
  };

  return (
    <div className="px-8 py-6">
      <PageHeader
        title="Collections"
        description="Organize knowledge into collections for structured access control"
        action={
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            New collection
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}
        </div>
      ) : collections.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="w-6 h-6" />}
          title="No collections yet"
          description="Create your first collection to organize company knowledge for your team."
          action={
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Create collection
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {collections.map((col) => (
            <CollectionCard
              key={col.id}
              collection={col}
              onEdit={setEditingCollection}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* Create modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Create collection"
        description="Collections organize your company's knowledge for structured access."
      >
        <CollectionForm
          onSubmit={handleCreate}
          onCancel={() => setIsCreateOpen(false)}
          isLoading={isSaving}
        />
      </Modal>

      {/* Edit modal */}
      <Modal
        isOpen={!!editingCollection}
        onClose={() => setEditingCollection(null)}
        title="Edit collection"
      >
        {editingCollection && (
          <CollectionForm
            initial={editingCollection}
            onSubmit={handleUpdate}
            onCancel={() => setEditingCollection(null)}
            isLoading={isSaving}
          />
        )}
      </Modal>
    </div>
  );
}
