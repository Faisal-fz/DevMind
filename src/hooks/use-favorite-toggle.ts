"use client";

import { useOptimisticToggle } from "@/hooks/use-optimistic-toggle";
import type { ToggleFavoriteResult } from "@/types/favorites";

const MESSAGES = {
  on: "Added to favorites",
  off: "Removed from favorites",
  error: "Couldn't update favorites. Please try again.",
};

interface UseFavoriteToggleOptions {
  // The confirmed value (server props or the drawer's item state)
  isFavorite: boolean;
  toggle: () => Promise<ToggleFavoriteResult>;
  // Called with the stored value after a successful toggle, e.g. to update local state
  onToggled?: (isFavorite: boolean) => void;
}

interface FavoriteToggle {
  isFavorite: boolean;
  isPending: boolean;
  toggleFavorite: () => void;
}

// The refresh updates card stars, sidebar favorites and the favorites-first order
export function useFavoriteToggle({
  isFavorite,
  toggle,
  onToggled,
}: UseFavoriteToggleOptions): FavoriteToggle {
  const { value, isPending, toggleValue } = useOptimisticToggle({
    value: isFavorite,
    toggle,
    getStored: (data) => data.isFavorite,
    messages: MESSAGES,
    onToggled,
  });

  return { isFavorite: value, isPending, toggleFavorite: toggleValue };
}
