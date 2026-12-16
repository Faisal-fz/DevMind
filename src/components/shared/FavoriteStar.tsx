import { Star } from "lucide-react";

// The small yellow star that marks a favorite on cards, rows and sidebar links
export default function FavoriteStar() {
  return (
    <Star className="size-3.5 shrink-0 fill-yellow-400 text-yellow-400" aria-label="Favorite" />
  );
}
