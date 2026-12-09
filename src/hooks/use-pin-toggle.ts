"use client";

import { startTransition, useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { TogglePinResult } from "@/types/items";

const TOGGLE_ERROR = "Couldn't update the pin. Please try again.";

interface UsePinToggleOptions {
  // The confirmed value (the drawer's item state)
  isPinned: boolean;
  toggle: () => Promise<TogglePinResult>;
  // Called with the stored value after a successful toggle, e.g. to update local state
  onToggled?: (isPinned: boolean) => void;
}

interface PinToggle {
  isPinned: boolean;
  isPending: boolean;
  togglePin: () => void;
}

// Shows the new value right away, reverts if the action fails, and refreshes server
// data (card pin icons, pinned-first order, dashboard Pinned section) once it succeeds
export function usePinToggle({ isPinned, toggle, onToggled }: UsePinToggleOptions): PinToggle {
  const router = useRouter();
  const [isPending, startToggle] = useTransition();
  const [optimisticIsPinned, setOptimisticIsPinned] = useOptimistic(isPinned);

  function togglePin() {
    if (isPending) return;
    startToggle(async () => {
      setOptimisticIsPinned(!isPinned);
      const result = await toggle();
      if (!result.success || !result.data) {
        toast.error(result.error ?? TOGGLE_ERROR);
        return;
      }

      const stored = result.data.isPinned;
      toast.success(stored ? "Item pinned" : "Item unpinned");
      // Inside the transition, so the optimistic value holds until the new data arrives
      startTransition(() => {
        onToggled?.(stored);
        router.refresh();
      });
    });
  }

  return { isPinned: optimisticIsPinned, isPending, togglePin };
}
