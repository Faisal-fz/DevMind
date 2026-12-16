import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import BillingStatusBadge from "@/components/billing/BillingStatusBadge";
import CancelSubscriptionDialog from "@/components/billing/CancelSubscriptionDialog";
import PlanPicker from "@/components/billing/PlanPicker";
import ProfileSection from "@/components/profile/ProfileSection";
import type { SubscriptionStatus } from "@/generated/prisma/client";
import { isBillingEnabled } from "@/lib/billing/access";
import { computeIsPro } from "@/lib/billing/status";
import { BILLING_PLANS } from "@/lib/constants/billing";
import { getBillingSummary } from "@/lib/db/billing";
import { formatLongDate } from "@/lib/format";
import type { BillingSummary } from "@/types/billing";

// Statuses Razorpay can charge again, so the user can cancel them. That includes a halted subscription:
// it starts charging again if the card is updated from Razorpay's email.
const CANCELLABLE_STATUSES: ReadonlySet<SubscriptionStatus> = new Set(["ACTIVE", "PENDING", "HALTED"]);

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

function HaltedNotice({ hasPro }: { hasPro: boolean }) {
  return (
    <p
      role="alert"
      className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      {hasPro
        ? "Your last payment failed. You keep Pro until the date above, then you can subscribe again."
        : "Your last payment failed, so Pro has ended. Subscribe again to get it back. Your old subscription is cancelled first, so you won't be charged twice."}
    </p>
  );
}

interface SubscriptionDetailsProps {
  summary: BillingSummary;
  hasPro: boolean;
}

function SubscriptionDetails({ summary, hasPro }: SubscriptionDetailsProps) {
  const planLabel = summary.plan ? BILLING_PLANS[summary.plan].label : null;
  const canCancel = CANCELLABLE_STATUSES.has(summary.status) && !summary.cancelAtPeriodEnd;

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
      {summary.status === "HALTED" && <HaltedNotice hasPro={hasPro} />}
      {canCancel && (
        <CancelSubscriptionDialog
          currentPeriodEnd={summary.currentPeriodEnd?.toISOString() ?? null}
          status={summary.status}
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
  // A halted subscription is shown even after access ends, to explain why it ended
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
      <div className="space-y-6">
        {showSubscription && <SubscriptionDetails summary={summary} hasPro={hasPro} />}
        {!hasPro && (
          <PlanPicker
            name={session?.user?.name}
            email={session?.user?.email}
            submitLabel={summary.status === "HALTED" ? "Subscribe again" : undefined}
          />
        )}
      </div>
    </ProfileSection>
  );
}
