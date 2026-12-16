"use client";

import { startTransition, useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

interface ToggleResult<Data> {
  success: boolean;
  data?: Data;
  error?: string;
}

interface UseOptimisticToggleOptions<Data> {
  // The confirmed value (server props or local state)
  value: boolean;
  toggle: () => Promise<ToggleResult<Data>>;
  // Reads the stored value from a successful result
  getStored: (data: Data) => boolean;
  messages: { on: string; off: string; error: string };
  // Called with the stored value after a successful toggle, e.g. to update local state
  onToggled?: (value: boolean) => void;
}

interface OptimisticToggle {
  value: boolean;
  isPending: boolean;
  toggleValue: () => void;
}

// Shows the new value right away, reverts if the action fails, and refreshes server
// data once it succeeds
export function useOptimisticToggle<Data>({
  value,
  toggle,
  getStored,
  messages,
  onToggled,
}: UseOptimisticToggleOptions<Data>): OptimisticToggle {
  const router = useRouter();
  const [isPending, startToggle] = useTransition();
  const [optimisticValue, setOptimisticValue] = useOptimistic(value);

  function toggleValue() {
    if (isPending) return;
    startToggle(async () => {
      setOptimisticValue(!value);
      try {
        const result = await toggle();
        if (!result.success || !result.data) {
          toast.error(result.error ?? messages.error);
          return;
        }

        const stored = getStored(result.data);
        toast.success(stored ? messages.on : messages.off);
        // Inside the transition, so the optimistic value holds until the new data arrives
        startTransition(() => {
          onToggled?.(stored);
          router.refresh();
        });
      } catch {
        toast.error(messages.error);
      }
    });
  }

  return { value: optimisticValue, isPending, toggleValue };
}
