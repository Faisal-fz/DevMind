"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cancelSubscription } from "@/actions/billing";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { GENERIC_ERROR } from "@/lib/constants/errors";

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

interface CancelSubscriptionDialogProps {
  // ISO date the current paid period ends
  currentPeriodEnd: string | null;
}

export default function CancelSubscriptionDialog({ currentPeriodEnd }: CancelSubscriptionDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const periodEnd = currentPeriodEnd ? DATE_FORMAT.format(new Date(currentPeriodEnd)) : null;

  function handleSuccess() {
    toast.success("Subscription cancelled", {
      description: periodEnd ? `You keep Pro until ${periodEnd}.` : undefined,
    });
    router.refresh();
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      trigger={<Button variant="outline">Cancel subscription</Button>}
      title="Cancel your Pro subscription?"
      description={
        <>
          {periodEnd
            ? `You keep Pro until ${periodEnd}, and you won't be charged again.`
            : "You keep Pro until the end of the current billing period, and you won't be charged again."}{" "}
          Nothing is refunded for the time left.
        </>
      }
      confirmLabel="Cancel subscription"
      pendingLabel="Cancelling..."
      cancelLabel="Keep Pro"
      action={cancelSubscription}
      onSuccess={handleSuccess}
      errorMessage={GENERIC_ERROR}
    />
  );
}
