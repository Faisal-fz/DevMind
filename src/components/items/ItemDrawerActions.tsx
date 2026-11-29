"use client";

import { Copy, Pencil, Pin, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import type { ItemDetailData } from "@/types/items";

interface ItemDrawerActionsProps {
  item: ItemDetailData;
  onEdit: () => void;
}

// What Copy puts on the clipboard: the text, the link, or the file URL, depending on the type
function getCopyValue(item: ItemDetailData): string | null {
  if (item.contentType === "URL") return item.url;
  if (item.contentType === "FILE") return item.fileUrl;
  return item.content;
}

export default function ItemDrawerActions({ item, onEdit }: ItemDrawerActionsProps) {
  const copyValue = getCopyValue(item);

  async function handleCopy() {
    if (!copyValue) return;
    try {
      await navigator.clipboard.writeText(copyValue);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  }

  return (
    <div className="flex items-center gap-1 border-y px-4 py-3">
      <Button
        variant="ghost"
        aria-pressed={item.isFavorite}
        className={cn(item.isFavorite && "text-yellow-400 hover:text-yellow-400")}
      >
        <Star className={cn(item.isFavorite && "fill-yellow-400")} />
        Favorite
      </Button>
      <Button variant="ghost" aria-pressed={item.isPinned}>
        <Pin className={cn(item.isPinned && "fill-current")} />
        {item.isPinned ? "Pinned" : "Pin"}
      </Button>
      <Button variant="ghost" onClick={handleCopy} disabled={!copyValue}>
        <Copy />
        Copy
      </Button>
      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" onClick={onEdit}>
          <Pencil />
          Edit
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Delete item"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 />
        </Button>
      </div>
    </div>
  );
}
