"use client";

import { useState } from "react";
import { Ellipsis, Pencil, Star, Trash2 } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import CollectionDialog from "@/components/collections/CollectionDialog";
import DeleteCollectionDialog from "@/components/collections/DeleteCollectionDialog";
import { toggleCollectionFavorite } from "@/actions/collections";
import { useFavoriteToggle } from "@/hooks/use-favorite-toggle";
import type { CollectionInfo } from "@/types/collections";

interface CollectionCardMenuProps {
  collection: CollectionInfo;
}

// The 3-dots menu on a collection card; sits above the card's link overlay
export default function CollectionCardMenu({ collection }: CollectionCardMenuProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { isFavorite, isPending, toggleFavorite } = useFavoriteToggle({
    isFavorite: collection.isFavorite,
    toggle: () => toggleCollectionFavorite(collection.id),
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${collection.name}`}
              className="relative z-10 -mt-1 -mr-2 shrink-0 text-muted-foreground"
            />
          }
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            <Pencil />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem onClick={toggleFavorite} disabled={isPending}>
            <Star className={cn(isFavorite && "fill-yellow-400 text-yellow-400")} />
            {isFavorite ? "Unfavorite" : "Favorite"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <CollectionDialog collection={collection} open={editOpen} onOpenChange={setEditOpen} />
      <DeleteCollectionDialog
        collectionId={collection.id}
        collectionName={collection.name}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </>
  );
}
