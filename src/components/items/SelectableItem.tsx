"use client";

import type { DragEvent, ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "cn";
import { DRAG_ITEMS_TYPE, useItemSelection } from "@/components/items/ItemSelectionProvider";

interface SelectableItemProps {
  itemId: string;
  as: "article" | "li";
  className: string;
  children: ReactNode;
}

// Root of an image card or file row: draggable onto folder tiles, and shows a check in select mode.
// Clicks still go to ItemCardButton, which selects instead of opening the drawer in select mode.
export default function SelectableItem({ itemId, as: Tag, className, children }: SelectableItemProps) {
  const selection = useItemSelection();
  if (!selection) return <Tag className={className}>{children}</Tag>;

  const { selectMode, selectedIds, getDragItemIds } = selection;
  const isSelected = selectedIds.has(itemId);

  function handleDragStart(event: DragEvent<HTMLElement>) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(DRAG_ITEMS_TYPE, JSON.stringify(getDragItemIds(itemId)));
  }

  return (
    <Tag
      draggable
      onDragStart={handleDragStart}
      className={cn(className, isSelected && "ring-2 ring-primary")}
    >
      {children}
      {selectMode && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-2 left-2 z-10 flex size-5 items-center justify-center rounded-md border shadow-sm",
            isSelected
              ? "border-primary bg-primary text-primary-foreground"
              : "border-foreground/40 bg-background/80",
          )}
        >
          {isSelected && <Check className="size-3.5" />}
        </span>
      )}
    </Tag>
  );
}
