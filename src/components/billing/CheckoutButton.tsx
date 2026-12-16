"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { createSubscription, verifySubscriptionPayment } from "@/actions/billing";
import { Button } from "@/components/ui/button";
import type { BillingPlan } from "@/generated/prisma/client";
import { useRateLimitToast } from "@/hooks/use-rate-limit-toast";
import { BILLING_PLANS } from "@/lib/constants/billing";
import { GENERIC_ERROR } from "@/lib/constants/errors";
import { REFUNDS_LINK, TERMS_LINK } from "@/lib/constants/legal";
import type {
  RazorpayCheckoutConstructor,
  RazorpayCheckoutFailure,
  RazorpayCheckoutSuccess,
} from "@/types/razorpay-checkout";

declare global {
  interface Window {
    Razorpay?: RazorpayCheckoutConstructor;
  }
}

const CHECKOUT_SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";
// The app logo's blue (--sidebar-primary in dark mode); Checkout needs a hex color
const CHECKOUT_THEME_COLOR = "#1d4ed8";
// The payment already went through, so this mustn't invite a second one; the webhook turns Pro on
const VERIFY_REQUEST_ERROR =
  "Couldn't confirm your payment. If you were charged, Pro will switch on in a few minutes.";
const CHECKOUT_UNAVAILABLE_ERROR = "Checkout isn't available right now. Please try again later.";

interface RateLimitState {
  error?: string;
  rateLimited?: boolean;
}

interface CheckoutButtonProps {
  plan: BillingPlan;
  name?: string | null;
  email?: string | null;
  className?: string;
  label?: string;
}

// Checkout can report one failure more than once, so failures share a toast
const PAYMENT_FAILED_TOAST_ID = "razorpay-payment-failed";

// Razorpay's description is a full sentence (or just "Payment failed"), so it's shown on its own
function paymentFailedMessage(response: RazorpayCheckoutFailure): string {
  return response.error.description?.trim() || "Payment failed. Please try again.";
}

export default function CheckoutButton({
  plan,
  name,
  email,
  className,
  label = "Upgrade to Pro",
}: CheckoutButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [scriptReady, setScriptReady] = useState(false);
  const [rateLimitState, setRateLimitState] = useState<RateLimitState>({});
  useRateLimitToast(rateLimitState);

  function verifyPayment(response: RazorpayCheckoutSuccess) {
    startTransition(async () => {
      try {
        const result = await verifySubscriptionPayment({
          paymentId: response.razorpay_payment_id,
          subscriptionId: response.razorpay_subscription_id,
          signature: response.razorpay_signature,
        });
        if (!result.success || !result.data) {
          toast.error(result.error ?? GENERIC_ERROR);
          return;
        }
        // Razorpay can take a moment to activate a subscription after the first payment
        if (result.data.isPro) toast.success("Welcome to Pro");
        else toast.success("Payment received. Pro will switch on in a minute or two.");
        router.refresh();
      } catch {
        toast.error(VERIFY_REQUEST_ERROR);
      }
    });
  }

  function openCheckout(subscriptionId: string) {
    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    if (!keyId || !window.Razorpay) {
      toast.error(CHECKOUT_UNAVAILABLE_ERROR);
      return;
    }

    const checkout = new window.Razorpay({
      key: keyId,
      subscription_id: subscriptionId,
      name: "DevMind",
      description: `Pro, billed ${BILLING_PLANS[plan].label.toLowerCase()}`,
      prefill: { name: name ?? undefined, email: email ?? undefined },
      theme: { color: CHECKOUT_THEME_COLOR },
      handler: verifyPayment,
      modal: { ondismiss: () => toast("Checkout closed") },
    });
    checkout.on("payment.failed", (response) =>
      toast.error(paymentFailedMessage(response), { id: PAYMENT_FAILED_TOAST_ID }),
    );
    checkout.open();
  }

  function handleClick() {
    startTransition(async () => {
      try {
        const result = await createSubscription({ plan });
        if (!result.success || !result.data) {
          if (result.rateLimited) setRateLimitState(result);
          else toast.error(result.error ?? GENERIC_ERROR);
          return;
        }
        openCheckout(result.data.subscriptionId);
      } catch {
        toast.error(GENERIC_ERROR);
      }
    });
  }

  return (
    <>
      <Script
        src={CHECKOUT_SCRIPT_URL}
        strategy="lazyOnload"
        onReady={() => setScriptReady(true)}
        onError={() => toast.error(CHECKOUT_UNAVAILABLE_ERROR)}
      />
      <Button
        onClick={handleClick}
        disabled={!scriptReady || isPending}
        className={cn("w-full sm:w-auto", className)}
      >
        <Sparkles aria-hidden />
        {isPending ? "Please wait..." : label}
      </Button>
      <p className="mt-3 text-xs text-muted-foreground">
        Renews automatically until you cancel. Payments aren&apos;t refunded. See{" "}
        <Link href={TERMS_LINK.href} className="underline underline-offset-4 hover:text-foreground">
          Terms
        </Link>{" "}
        and{" "}
        <Link href={REFUNDS_LINK.href} className="underline underline-offset-4 hover:text-foreground">
          {REFUNDS_LINK.label}
        </Link>
        .
      </p>
    </>
  );
}
