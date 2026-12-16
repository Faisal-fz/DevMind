"use client";

import { useOptimisticToggle } from "@/hooks/use-optimistic-toggle";
import type { TogglePinResult } from "@/types/items";

const MESSAGES = {
  on: "Item pinned",
  off: "Item unpinned",
  error: "Couldn't update the pin. Please try again.",
};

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

// The refresh updates card pin icons, the pinned-first order and the dashboard Pinned section
export function usePinToggle({ isPinned, toggle, onToggled }: UsePinToggleOptions): PinToggle {
  const { value, isPending, toggleValue } = useOptimisticToggle({
    value: isPinned,
    toggle,
    getStored: (data) => data.isPinned,
    messages: MESSAGES,
    onToggled,
  });

  return { isPinned: value, isPending, togglePin: toggleValue };
}
