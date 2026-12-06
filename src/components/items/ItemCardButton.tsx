"use client";

import { useItemDrawer } from "@/components/items/ItemDrawerProvider";
import { useItemSelection } from "@/components/items/ItemSelectionProvider";

interface ItemCardButtonProps {
  itemId: string;
  title: string;
}

// The card's title as a button whose ::after covers the whole (relative) card,
// so the server-rendered ItemCard opens the drawer on click without nesting blocks in a button.
// In select mode (images and files pages) it selects the item instead.
export default function ItemCardButton({ itemId, title }: ItemCardButtonProps) {
  const { openItem } = useItemDrawer();
  const selection = useItemSelection();
  const selectMode = selection?.selectMode ?? false;

  return (
    <button
      type="button"
      onClick={() => (selectMode ? selection?.toggleItem(itemId) : openItem(itemId))}
      aria-pressed={selectMode ? selection?.selectedIds.has(itemId) : undefined}
      className="truncate text-left font-medium outline-none after:absolute after:inset-0 after:cursor-pointer after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
    >
      {title}
    </button>
  );
}
