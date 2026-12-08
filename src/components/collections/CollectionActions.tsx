"use client";

import { useState } from "react";
import { Pencil, Star, Trash2 } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import CollectionDialog from "@/components/collections/CollectionDialog";
import DeleteCollectionDialog from "@/components/collections/DeleteCollectionDialog";
import type { CollectionInfo } from "@/types/collections";

interface CollectionActionsProps {
  collection: CollectionInfo;
}

// Favorite, Edit and Delete buttons in the /collections/[id] header
export default function CollectionActions({ collection }: CollectionActionsProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const favoriteLabel = collection.isFavorite ? "Favorite" : "Not a favorite";

  return (
    <div className="flex shrink-0 items-center gap-1">
      {/* Display only until favorite toggling is built */}
      <Button
        variant="ghost"
        size="icon"
        aria-label={favoriteLabel}
        aria-pressed={collection.isFavorite}
        title={favoriteLabel}
      >
        <Star className={cn(collection.isFavorite && "fill-yellow-400 text-yellow-400")} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Edit collection"
        title="Edit collection"
        onClick={() => setEditOpen(true)}
      >
        <Pencil />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Delete collection"
        title="Delete collection"
        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => setDeleteOpen(true)}
      >
        <Trash2 />
      </Button>

      <CollectionDialog collection={collection} open={editOpen} onOpenChange={setEditOpen} />
      <DeleteCollectionDialog
        collectionId={collection.id}
        collectionName={collection.name}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        redirectTo="/collections"
      />
    </div>
  );
}
