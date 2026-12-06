"use client";

import { FolderMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useItemSelection } from "@/components/items/ItemSelectionProvider";
import { useMoveItems } from "@/hooks/use-move-items";

interface RemoveFromFolderButtonProps {
  itemId: string;
  title: string;
}

// Takes one item out of its folder (the item is kept). Sits above the card's click overlay (z-10).
export default function RemoveFromFolderButton({ itemId, title }: RemoveFromFolderButtonProps) {
  const selection = useItemSelection();
  const { moveItems, isPending } = useMoveItems();
  // In select mode the selection bar handles moving
  if (selection?.selectMode) return null;

  return (
    <Button
      variant="ghost"
      size="icon"
      className="relative z-10 shrink-0 text-muted-foreground hover:text-foreground"
      aria-label={`Remove ${title} from folder`}
      title="Remove from folder"
      disabled={isPending}
      onClick={() => void moveItems([itemId], null)}
    >
      <FolderMinus />
    </Button>
  );
}
