"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

interface RateLimitableState {
  error?: string;
  rateLimited?: boolean;
}

// Each submission returns a new state object, so repeated limits toast again.
// The ref stops a repeat toast when Next re-shows a kept-mounted route and re-runs effects.
export function useRateLimitToast(state: RateLimitableState): void {
  const lastToasted = useRef<RateLimitableState | null>(null);

  useEffect(() => {
    if (!state.rateLimited || !state.error || lastToasted.current === state) return;
    lastToasted.current = state;
    toast.error(state.error);
  }, [state]);
}
