"use client";

import { Copy, Download, Pencil, Pin, Star } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import DeleteItemDialog from "@/components/items/DeleteItemDialog";
import { toggleItemFavorite, toggleItemPin } from "@/actions/items";
import { useFavoriteToggle } from "@/hooks/use-favorite-toggle";
import { usePinToggle } from "@/hooks/use-pin-toggle";
import { getItemFileUrl } from "@/lib/uploads";
import type { ItemDetailData } from "@/types/items";

// Icon-only on phones so every action fits; the label stays for screen readers
const ACTION_CLASS = "max-sm:size-10 max-sm:px-0";
const LABEL_CLASS = "max-sm:sr-only";

interface ItemDrawerActionsProps {
  item: ItemDetailData;
  onEdit: () => void;
  onDeleted: () => void;
  onFavoriteChange: (itemId: string, isFavorite: boolean) => void;
  onPinChange: (itemId: string, isPinned: boolean) => void;
}

// What Copy puts on the clipboard: the text, the link, or the file's download link
function getCopyValue(item: ItemDetailData): string | null {
  if (item.contentType === "URL") return item.url;
  if (item.contentType === "FILE") {
    return `${window.location.origin}${getItemFileUrl(item.id, { download: true })}`;
  }
  return item.content;
}

export default function ItemDrawerActions({
  item,
  onEdit,
  onDeleted,
  onFavoriteChange,
  onPinChange,
}: ItemDrawerActionsProps) {
  const { isFavorite, isPending, toggleFavorite } = useFavoriteToggle({
    isFavorite: item.isFavorite,
    toggle: () => toggleItemFavorite(item.id),
    onToggled: (stored) => onFavoriteChange(item.id, stored),
  });
  const { isPinned, isPending: isPinPending, togglePin } = usePinToggle({
    isPinned: item.isPinned,
    toggle: () => toggleItemPin(item.id),
    onToggled: (stored) => onPinChange(item.id, stored),
  });
  const canCopy = item.contentType === "FILE" ? item.hasFile : Boolean(getCopyValue(item));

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
        aria-pressed={isFavorite}
        className={cn(ACTION_CLASS, isFavorite && "text-yellow-400 hover:text-yellow-400")}
        onClick={toggleFavorite}
        disabled={isPending}
      >
        <Star className={cn(isFavorite && "fill-yellow-400")} />
        <span className={LABEL_CLASS}>Favorite</span>
      </Button>
      <Button
        variant="ghost"
        aria-pressed={isPinned}
        className={ACTION_CLASS}
        onClick={togglePin}
        disabled={isPinPending}
      >
        <Pin className={cn(isPinned && "fill-current")} />
        <span className={LABEL_CLASS}>{isPinned ? "Pinned" : "Pin"}</span>
      </Button>
      <Button variant="ghost" className={ACTION_CLASS} onClick={handleCopy} disabled={!canCopy}>
        <Copy />
        <span className={LABEL_CLASS}>Copy</span>
      </Button>
      {item.contentType === "FILE" && item.hasFile && (
        <Button
          variant="ghost"
          className={ACTION_CLASS}
          nativeButton={false}
          render={<a href={getItemFileUrl(item.id, { download: true })} download={item.fileName ?? true} />}
        >
          <Download />
          <span className={LABEL_CLASS}>Download</span>
        </Button>
      )}
      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" className={ACTION_CLASS} onClick={onEdit}>
          <Pencil />
          <span className={LABEL_CLASS}>Edit</span>
        </Button>
        <DeleteItemDialog itemId={item.id} itemTitle={item.title} onDeleted={onDeleted} />
      </div>
    </div>
  );
}
