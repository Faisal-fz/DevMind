"use client";

import { startTransition, useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ToggleFavoriteResult } from "@/types/favorites";

const TOGGLE_ERROR = "Couldn't update favorites. Please try again.";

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

// Shows the new value right away, reverts if the action fails, and refreshes server
// data (card stars, sidebar favorites, favorites-first order) once it succeeds
export function useFavoriteToggle({
  isFavorite,
  toggle,
  onToggled,
}: UseFavoriteToggleOptions): FavoriteToggle {
  const router = useRouter();
  const [isPending, startToggle] = useTransition();
  const [optimisticIsFavorite, setOptimisticIsFavorite] = useOptimistic(isFavorite);

  function toggleFavorite() {
    if (isPending) return;
    startToggle(async () => {
      setOptimisticIsFavorite(!isFavorite);
      const result = await toggle();
      if (!result.success || !result.data) {
        toast.error(result.error ?? TOGGLE_ERROR);
        return;
      }

      const stored = result.data.isFavorite;
      toast.success(stored ? "Added to favorites" : "Removed from favorites");
      // Inside the transition, so the optimistic value holds until the new data arrives
      startTransition(() => {
        onToggled?.(stored);
        router.refresh();
      });
    });
  }

  return { isFavorite: optimisticIsFavorite, isPending, toggleFavorite };
}
