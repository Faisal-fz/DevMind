"use client";

import { Star } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { useFavoriteToggle } from "@/hooks/use-favorite-toggle";
import type { ToggleFavoriteResult } from "@/types/favorites";

interface FavoriteButtonProps {
  isFavorite: boolean;
  toggle: () => Promise<ToggleFavoriteResult>;
}

// The star button in the collection and folder page headers
export default function FavoriteButton({ isFavorite: stored, toggle }: FavoriteButtonProps) {
  const { isFavorite, isPending, toggleFavorite } = useFavoriteToggle({
    isFavorite: stored,
    toggle,
  });
  const label = isFavorite ? "Remove from favorites" : "Add to favorites";

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      aria-pressed={isFavorite}
      title={label}
      onClick={toggleFavorite}
      disabled={isPending}
    >
      <Star className={cn(isFavorite && "fill-yellow-400 text-yellow-400")} />
    </Button>
  );
}
