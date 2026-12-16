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
// Sits above the card's click overlay (z-10). Below lg it's 40px for touch; the negative margins
// keep the icon and the card height the same.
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
      className="relative z-10 -mt-2 -mr-3 -mb-3 size-10 shrink-0 lg:mt-0 lg:-mr-1.5 lg:-mb-1.5 lg:size-7 text-muted-foreground hover:text-foreground"
      aria-label={`Copy ${title}`}
      title="Copy"
      onClick={handleCopy}
    >
      {copied ? <Check className="text-emerald-500" /> : <Copy />}
    </Button>
  );
}
