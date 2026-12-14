"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

// One id, so hitting a limit again replaces the toast instead of stacking another
const UPGRADE_TOAST_ID = "upgrade-required";

// Returns a function that shows a free-tier limit error with an "Upgrade" action to the Billing settings.
// Call it when an action returns upgradeRequired or the upload returns 403.
export function useUpgradeToast(): (message: string) => void {
  const router = useRouter();

  return useCallback(
    (message: string) => {
      toast.error(message, {
        id: UPGRADE_TOAST_ID,
        action: { label: "Upgrade", onClick: () => router.push("/settings") },
      });
    },
    [router],
  );
}
