"use client";

import { Copy, Download, Pencil, Pin, Star } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import DeleteItemDialog from "@/components/items/DeleteItemDialog";
import { getItemFileUrl } from "@/lib/uploads";
import type { ItemDetailData } from "@/types/items";

interface ItemDrawerActionsProps {
  item: ItemDetailData;
  onEdit: () => void;
  onDeleted: () => void;
}

// What Copy puts on the clipboard: the text, the link, or the file's download link
function getCopyValue(item: ItemDetailData): string | null {
  if (item.contentType === "URL") return item.url;
  if (item.contentType === "FILE") {
    return `${window.location.origin}${getItemFileUrl(item.id, { download: true })}`;
  }
  return item.content;
}

export default function ItemDrawerActions({ item, onEdit, onDeleted }: ItemDrawerActionsProps) {
  const canCopy = item.contentType === "FILE" ? item.fileUrl !== null : Boolean(getCopyValue(item));

  async function handleCopy() {
    const copyValue = getCopyValue(item);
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
      <Button variant="ghost" onClick={handleCopy} disabled={!canCopy}>
        <Copy />
        Copy
      </Button>
      {item.contentType === "FILE" && item.fileUrl && (
        <Button
          variant="ghost"
          nativeButton={false}
          render={<a href={getItemFileUrl(item.id, { download: true })} download={item.fileName ?? true} />}
        >
          <Download />
          Download
        </Button>
      )}
      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" onClick={onEdit}>
          <Pencil />
          Edit
        </Button>
        <DeleteItemDialog itemId={item.id} itemTitle={item.title} onDeleted={onDeleted} />
      </div>
    </div>
  );
}
