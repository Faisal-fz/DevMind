"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UPGRADE_PATH } from "@/lib/constants/billing";

// One id, so hitting a limit again replaces the toast instead of stacking another
const UPGRADE_TOAST_ID = "upgrade-required";

// Returns a function that shows a free-tier limit error with an "Upgrade" action to /upgrade.
// Call it when an action returns upgradeRequired or the upload returns 403.
export function useUpgradeToast(): (message: string) => void {
  const router = useRouter();

  return useCallback(
    (message: string) => {
      toast.error(message, {
        id: UPGRADE_TOAST_ID,
        action: { label: "Upgrade", onClick: () => router.push(UPGRADE_PATH) },
      });
    },
    [router],
  );
}
