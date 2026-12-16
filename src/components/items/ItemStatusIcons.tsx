import { Pin } from "lucide-react";
import FavoriteStar from "@/components/shared/FavoriteStar";

interface ItemStatusIconsProps {
  isPinned: boolean;
  isFavorite: boolean;
}

// The pin and favorite marks next to an item's title
export default function ItemStatusIcons({ isPinned, isFavorite }: ItemStatusIconsProps) {
  return (
    <>
      {isPinned && (
        <Pin className="size-3.5 shrink-0 text-muted-foreground" aria-label="Pinned" />
      )}
      {isFavorite && <FavoriteStar />}
    </>
  );
}
