"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { cancelSubscription } from "@/actions/billing";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useRateLimitToast } from "@/hooks/use-rate-limit-toast";
import { GENERIC_ERROR } from "@/lib/constants/errors";

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

interface RateLimitState {
  error?: string;
  rateLimited?: boolean;
}

interface CancelSubscriptionDialogProps {
  // ISO date the current paid period ends
  currentPeriodEnd: string | null;
}

export default function CancelSubscriptionDialog({ currentPeriodEnd }: CancelSubscriptionDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [rateLimitState, setRateLimitState] = useState<RateLimitState>({});
  useRateLimitToast(rateLimitState);

  const periodEnd = currentPeriodEnd ? DATE_FORMAT.format(new Date(currentPeriodEnd)) : null;

  function handleOpenChange(nextOpen: boolean) {
    // Keep the dialog open while the cancellation is in flight
    if (isPending) return;
    setOpen(nextOpen);
  }

  function handleCancel() {
    startTransition(async () => {
      const result = await cancelSubscription();
      if (!result.success) {
        if (result.rateLimited) setRateLimitState(result);
        else toast.error(result.error ?? GENERIC_ERROR);
        return;
      }
      setOpen(false);
      toast.success("Subscription cancelled", {
        description: periodEnd ? `You keep Pro until ${periodEnd}.` : undefined,
      });
      router.refresh();
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger render={<Button variant="outline" />}>Cancel subscription</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <TriangleAlert />
          </AlertDialogMedia>
          <AlertDialogTitle>Cancel your Pro subscription?</AlertDialogTitle>
          <AlertDialogDescription>
            {periodEnd
              ? `You keep Pro until ${periodEnd}, and you won't be charged again.`
              : "You keep Pro until the end of the current billing period, and you won't be charged again."}{" "}
            Nothing is refunded for the time left.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Keep Pro</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={handleCancel} disabled={isPending}>
            {isPending ? "Cancelling..." : "Cancel subscription"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
