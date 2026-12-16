"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useUpgradeToast } from "@/hooks/use-upgrade-toast";

interface AiResult<Data> {
  success: boolean;
  data?: Data;
  error?: string;
  // Free user: show the upgrade toast
  upgradeRequired?: boolean;
}

interface UseAiRequestOptions<Data> {
  request: () => Promise<AiResult<Data>>;
  onSuccess: (data: Data) => void;
  // Shown when the request fails or the action gives no error of its own
  errorMessage: string;
  // For a parent that has to wait for the request, e.g. before saving
  onPendingChange?: (isPending: boolean) => void;
}

interface AiRequest {
  isPending: boolean;
  run: () => Promise<void>;
}

// Runs an AI action and shows its errors as toasts. The form or drawer can be closed while the
// request runs; whatever arrives after that is ignored.
export function useAiRequest<Data>({
  request,
  onSuccess,
  errorMessage,
  onPendingChange,
}: UseAiRequestOptions<Data>): AiRequest {
  const showUpgradeToast = useUpgradeToast();
  const [isPending, setIsPending] = useState(false);
  const isMounted = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  function updatePending(next: boolean) {
    setIsPending(next);
    onPendingChange?.(next);
  }

  async function run() {
    updatePending(true);
    try {
      const result = await request();
      if (!isMounted.current) return;
      if (result.success && result.data) {
        onSuccess(result.data);
        return;
      }
      const message = result.error ?? errorMessage;
      if (result.upgradeRequired) showUpgradeToast(message);
      else toast.error(message);
    } catch {
      if (isMounted.current) toast.error(errorMessage);
    } finally {
      updatePending(false);
    }
  }

  return { isPending, run };
}
