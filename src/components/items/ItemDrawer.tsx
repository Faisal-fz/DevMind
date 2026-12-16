"use client";

import { useState } from "react";
import { File } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import ItemDrawerActions from "@/components/items/ItemDrawerActions";
import ItemDrawerDetails from "@/components/items/ItemDrawerDetails";
import ItemDrawerEditForm from "@/components/items/ItemDrawerEditForm";
import {
  ITEM_TYPE_BG_COLORS,
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  getItemTypeLabel,
  isItemTypeName,
} from "@/lib/constants/item-types";
import type { ItemDetailData } from "@/types/items";

const SHEET_CLASS = "gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl";

interface ItemDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: ItemDetailData | null;
  error: string | null;
  onItemUpdated: (item: ItemDetailData) => void;
  onItemDeleted: () => void;
  onFavoriteChange: (itemId: string, isFavorite: boolean) => void;
  onPinChange: (itemId: string, isPinned: boolean) => void;
}

interface ItemDrawerBodyProps {
  item: ItemDetailData;
  onClose: () => void;
  onItemUpdated: (item: ItemDetailData) => void;
  onItemDeleted: () => void;
  onFavoriteChange: (itemId: string, isFavorite: boolean) => void;
  onPinChange: (itemId: string, isPinned: boolean) => void;
}

export default function ItemDrawer({
  open,
  onOpenChange,
  item,
  error,
  onItemUpdated,
  onItemDeleted,
  onFavoriteChange,
  onPinChange,
}: ItemDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className={SHEET_CLASS}>
        {item ? (
          // Keyed by id so opening another item always starts in view mode
          <ItemDrawerBody
            key={item.id}
            item={item}
            onClose={() => onOpenChange(false)}
            onItemUpdated={onItemUpdated}
            onItemDeleted={onItemDeleted}
            onFavoriteChange={onFavoriteChange}
            onPinChange={onPinChange}
          />
        ) : error ? (
          <ItemDrawerError message={error} />
        ) : (
          <ItemDrawerSkeleton />
        )}
      </SheetContent>
    </Sheet>
  );
}

function ItemDrawerBody({
  item,
  onClose,
  onItemUpdated,
  onItemDeleted,
  onFavoriteChange,
  onPinChange,
}: ItemDrawerBodyProps) {
  const [isEditing, setIsEditing] = useState(false);
  // An accepted AI rewrite for the edit form to start with
  const [draftContent, setDraftContent] = useState<string>();
  const typeName = isItemTypeName(item.typeName) ? item.typeName : null;
  const Icon = typeName ? ITEM_TYPE_ICONS[typeName] : File;

  function startEditing(content?: string) {
    setDraftContent(content);
    setIsEditing(true);
  }

  return (
    <>
      <SheetHeader className="flex-row items-start gap-4 p-6 pr-12">
        <div
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-lg",
            typeName ? ITEM_TYPE_BG_COLORS[typeName] : "bg-muted",
          )}
        >
          <Icon className={cn("size-5", typeName ? ITEM_TYPE_TEXT_COLORS[typeName] : "")} />
        </div>
        <div className="min-w-0 space-y-2">
          <SheetTitle className="text-lg font-semibold break-words">{item.title}</SheetTitle>
          <SheetDescription className="flex flex-wrap gap-1.5">
            <Badge variant="secondary">{getItemTypeLabel(item.typeName)}</Badge>
            {item.language && <Badge variant="outline">{item.language}</Badge>}
          </SheetDescription>
        </div>
      </SheetHeader>
      {isEditing ? (
        <ItemDrawerEditForm
          item={item}
          initialContent={draftContent}
          onCancel={() => setIsEditing(false)}
          onSaved={(updated) => {
            onItemUpdated(updated);
            setIsEditing(false);
          }}
        />
      ) : (
        <>
          <ItemDrawerActions
            item={item}
            onEdit={() => startEditing()}
            onDeleted={onItemDeleted}
            onFavoriteChange={onFavoriteChange}
            onPinChange={onPinChange}
          />
          <ItemDrawerDetails item={item} onNavigate={onClose} onUseContent={startEditing} />
        </>
      )}
    </>
  );
}

function ItemDrawerError({ message }: { message: string }) {
  return (
    <SheetHeader className="p-6 pr-12">
      <SheetTitle>Item unavailable</SheetTitle>
      <SheetDescription>{message}</SheetDescription>
    </SheetHeader>
  );
}

function ItemDrawerSkeleton() {
  return (
    <div className="flex flex-col" aria-busy="true">
      <SheetTitle className="sr-only">Loading item</SheetTitle>
      <div className="flex items-start gap-4 p-6">
        <div className="size-11 animate-pulse rounded-lg bg-muted" />
        <div className="flex-1 space-y-2">
          <div className="h-6 w-2/3 animate-pulse rounded-md bg-muted" />
          <div className="h-5 w-32 animate-pulse rounded-md bg-muted" />
        </div>
      </div>
      <div className="h-14 animate-pulse border-y bg-muted/30" />
      <div className="space-y-6 p-6">
        <div className="h-4 w-24 animate-pulse rounded-md bg-muted" />
        <div className="h-5 w-3/4 animate-pulse rounded-md bg-muted" />
        <div className="h-48 animate-pulse rounded-lg bg-muted" />
        <div className="h-5 w-1/2 animate-pulse rounded-md bg-muted" />
      </div>
    </div>
  );
}
