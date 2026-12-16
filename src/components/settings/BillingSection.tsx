import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ExternalLink } from "lucide-react";
import { auth } from "@/auth";
import BillingStatusBadge from "@/components/billing/BillingStatusBadge";
import CancelSubscriptionDialog from "@/components/billing/CancelSubscriptionDialog";
import PlanPicker from "@/components/billing/PlanPicker";
import ProfileSection from "@/components/profile/ProfileSection";
import { buttonVariants } from "@/components/ui/button";
import type { SubscriptionStatus } from "@/generated/prisma/client";
import { isBillingEnabled } from "@/lib/billing/access";
import { computeIsPro } from "@/lib/billing/status";
import { BILLING_PLANS } from "@/lib/constants/billing";
import { getBillingSummary } from "@/lib/db/billing";
import { formatLongDate } from "@/lib/format";
import type { BillingSummary } from "@/types/billing";

// Statuses Razorpay will charge again at the end of the period, so the user can cancel them
const RENEWING_STATUSES: ReadonlySet<SubscriptionStatus> = new Set(["ACTIVE", "PENDING"]);

// After a failed payment the saved date is the end of the last paid period, usually in the past
const PERIOD_LABELS: Partial<Record<SubscriptionStatus, string>> = {
  ACTIVE: "Renews on",
  PENDING: "Paid until",
  HALTED: "Paid until",
};

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
      {children}
    </div>
  );
}

function PeriodLine({ summary }: { summary: BillingSummary }) {
  const periodEnd = summary.currentPeriodEnd && formatLongDate(summary.currentPeriodEnd);
  if (!periodEnd) return null;
  if (summary.cancelAtPeriodEnd) {
    return <p className="text-sm text-muted-foreground">Cancels on {periodEnd}. You keep Pro until then.</p>;
  }
  const label = PERIOD_LABELS[summary.status] ?? "Pro until";
  return (
    <p className="text-sm text-muted-foreground">
      {label} {periodEnd}
    </p>
  );
}

function HaltedNotice({ shortUrl }: { shortUrl: string | null }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-destructive">
        Payment failed. Update your payment method to continue with Pro.
        {!shortUrl && " Use the link in Razorpay's email about the failed payment."}
      </p>
      {shortUrl && (
        <a
          href={shortUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Update payment method
          <ExternalLink />
        </a>
      )}
    </div>
  );
}

function SubscriptionDetails({ summary }: { summary: BillingSummary }) {
  const planLabel = summary.plan ? BILLING_PLANS[summary.plan].label : null;
  const canCancel = RENEWING_STATUSES.has(summary.status) && !summary.cancelAtPeriodEnd;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium">Pro{planLabel && `, billed ${planLabel.toLowerCase()}`}</p>
          <PeriodLine summary={summary} />
        </div>
        <BillingStatusBadge status={summary.status} cancelAtPeriodEnd={summary.cancelAtPeriodEnd} />
      </div>
      {summary.status === "PENDING" && (
        <Notice>Your last payment failed and Razorpay is retrying it. You keep Pro meanwhile.</Notice>
      )}
      {summary.status === "HALTED" && <HaltedNotice shortUrl={summary.shortUrl} />}
      {canCancel && (
        <CancelSubscriptionDialog
          currentPeriodEnd={summary.currentPeriodEnd?.toISOString() ?? null}
          isPaymentPending={summary.status === "PENDING"}
        />
      )}
    </div>
  );
}

export default async function BillingSection() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  // Read after connection() so the flag comes from the running server's env, not the build
  if (!isBillingEnabled()) return null;

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/sign-in?callbackUrl=/settings");

  const summary = await getBillingSummary(userId);
  // A valid JWT for a user that no longer exists (e.g. deleted in another tab)
  if (!summary) redirect("/sign-in");

  // Worked out from the period end rather than the cached isPro, which goes stale if a webhook is missed
  // (and a scheduled cancellation, so Pro still ends on time if subscription.cancelled never arrives)
  const hasPro = computeIsPro(
    summary.status,
    summary.currentPeriodEnd,
    new Date(),
    summary.cancelAtPeriodEnd,
  );
  // A halted subscription is still live at Razorpay and resumes once the payment method is fixed, so it's
  // shown even after access ends: a new checkout on top of it could bill the user twice
  const showSubscription = hasPro || summary.status === "HALTED";

  return (
    <ProfileSection
      title="Billing"
      description={
        showSubscription
          ? "Your DevMind Pro plan"
          : "Upgrade to Pro for unlimited items, uploads and AI features"
      }
    >
      {showSubscription ? (
        <SubscriptionDetails summary={summary} />
      ) : (
        <PlanPicker name={session?.user?.name} email={session?.user?.email} />
      )}
    </ProfileSection>
  );
}
