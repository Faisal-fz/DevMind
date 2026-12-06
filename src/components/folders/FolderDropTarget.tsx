"use client";

import { useState, type DragEvent, type ReactNode } from "react";
import { cn } from "cn";
import { DRAG_ITEMS_TYPE } from "@/components/items/ItemSelectionProvider";
import { useMoveItems } from "@/hooks/use-move-items";

interface FolderDropTargetProps {
  folderId: string;
  folderName: string;
  children: ReactNode;
}

function isItemDrag(event: DragEvent<HTMLElement>): boolean {
  return event.dataTransfer.types.includes(DRAG_ITEMS_TYPE);
}

// The ids come from our own drag, but the drop is still a client payload, so keep only strings
function readItemIds(event: DragEvent<HTMLElement>): string[] {
  try {
    const value: unknown = JSON.parse(event.dataTransfer.getData(DRAG_ITEMS_TYPE));
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

// Wraps a folder tile so image cards and file rows can be dropped on it to move them in
export default function FolderDropTarget({ folderId, folderName, children }: FolderDropTargetProps) {
  const { moveItems, isPending } = useMoveItems();
  const [isOver, setIsOver] = useState(false);

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (!isItemDrag(event) || isPending) return;
    // preventDefault marks this as a valid drop target
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setIsOver(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    // Ignore leaving into the tile's own children
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setIsOver(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    if (!isItemDrag(event)) return;
    event.preventDefault();
    setIsOver(false);
    const itemIds = readItemIds(event);
    if (itemIds.length > 0) void moveItems(itemIds, { id: folderId, name: folderName });
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      aria-busy={isPending || undefined}
      className={cn(
        "rounded-xl transition-[box-shadow,opacity] duration-150",
        isOver && "ring-2 ring-primary ring-offset-2 ring-offset-background",
        isPending && "opacity-60",
      )}
    >
      {children}
    </div>
  );
}
