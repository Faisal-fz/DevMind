"use client";

import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useItemSelection } from "@/components/items/ItemSelectionProvider";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { getItemFileUrl } from "@/lib/uploads";

interface ItemCardCopyButtonProps {
  itemId: string;
  title: string;
  copyText: string | null;
  hasFile: boolean;
}

// Copies the item's content, link or file download link from the card without opening the drawer.
// Sits above the card's click overlay (z-10).
export default function ItemCardCopyButton({ itemId, title, copyText, hasFile }: ItemCardCopyButtonProps) {
  const selection = useItemSelection();
  const { copied, copy } = useCopyToClipboard();
  if (selection?.selectMode || (!copyText && !hasFile)) return null;

  function handleCopy() {
    const value = hasFile
      ? `${window.location.origin}${getItemFileUrl(itemId, { download: true })}`
      : copyText;
    if (value) void copy(value);
  }

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className="relative z-10 -mr-1.5 -mb-1.5 shrink-0 text-muted-foreground hover:text-foreground"
      aria-label={`Copy ${title}`}
      title="Copy"
      onClick={handleCopy}
    >
      {copied ? <Check className="text-emerald-500" /> : <Copy />}
    </Button>
  );
}
