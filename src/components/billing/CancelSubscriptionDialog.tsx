"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cancelSubscription } from "@/actions/billing";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { GENERIC_ERROR } from "@/lib/constants/errors";
import { formatLongDate } from "@/lib/format";

interface CancelSubscriptionDialogProps {
  // ISO date the current paid period ends
  currentPeriodEnd: string | null;
  // The last payment failed and is being retried, so cancelling ends Pro right away
  isPaymentPending: boolean;
}

function getDescription(periodEnd: string | null, isPaymentPending: boolean): string {
  if (isPaymentPending) {
    return "Your last payment failed, so Pro ends right away. Razorpay stops retrying the payment.";
  }
  const keepPro = periodEnd
    ? `You keep Pro until ${periodEnd}, and you won't be charged again.`
    : "You keep Pro until the end of the current billing period, and you won't be charged again.";
  return `${keepPro} Nothing is refunded for the time left.`;
}

export default function CancelSubscriptionDialog({
  currentPeriodEnd,
  isPaymentPending,
}: CancelSubscriptionDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const periodEnd = currentPeriodEnd ? formatLongDate(currentPeriodEnd) : null;

  function handleSuccess() {
    toast.success("Subscription cancelled", {
      description: periodEnd && !isPaymentPending ? `You keep Pro until ${periodEnd}.` : undefined,
    });
    router.refresh();
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      trigger={<Button variant="outline">Cancel subscription</Button>}
      title="Cancel your Pro subscription?"
      description={getDescription(periodEnd, isPaymentPending)}
      confirmLabel="Cancel subscription"
      pendingLabel="Cancelling..."
      cancelLabel="Keep Pro"
      action={cancelSubscription}
      onSuccess={handleSuccess}
      errorMessage={GENERIC_ERROR}
    />
  );
}
