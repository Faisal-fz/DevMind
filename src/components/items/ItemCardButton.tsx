"use client";

import { useItemDrawer } from "@/components/items/ItemDrawerProvider";

interface ItemCardButtonProps {
  itemId: string;
  title: string;
}

// The card's title as a button whose ::after covers the whole (relative) card,
// so the server-rendered ItemCard opens the drawer on click without nesting blocks in a button.
export default function ItemCardButton({ itemId, title }: ItemCardButtonProps) {
  const { openItem } = useItemDrawer();

  return (
    <button
      type="button"
      onClick={() => openItem(itemId)}
      className="truncate text-left font-medium outline-none after:absolute after:inset-0 after:cursor-pointer after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
    >
      {title}
    </button>
  );
}
