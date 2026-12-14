import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import PlanPicker from "@/components/billing/PlanPicker";
import ProfileSection from "@/components/profile/ProfileSection";
import { Badge } from "@/components/ui/badge";
import type { SubscriptionStatus } from "@/generated/prisma/client";
import { computeIsPro } from "@/lib/billing/status";
import { BILLING_PLANS } from "@/lib/constants/billing";
import { getBillingSummary } from "@/lib/db/billing";
import type { BillingSummary } from "@/types/billing";

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

const STATUS_LABELS: Record<SubscriptionStatus, string> = {
  NONE: "None",
  CREATED: "Awaiting payment",
  ACTIVE: "Active",
  PENDING: "Payment retrying",
  HALTED: "Payment failed",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
};

// Statuses that will charge again at the end of the period
const RENEWING_STATUSES: ReadonlySet<SubscriptionStatus> = new Set(["ACTIVE", "PENDING"]);

function ProPlanDetails({ summary }: { summary: BillingSummary }) {
  const planLabel = summary.plan ? BILLING_PLANS[summary.plan].label : null;
  const periodEnd = summary.currentPeriodEnd;
  const dateLabel = RENEWING_STATUSES.has(summary.status) ? "Renews on" : "Pro until";

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium">Pro{planLabel && `, billed ${planLabel.toLowerCase()}`}</p>
        {periodEnd && (
          <p className="text-sm text-muted-foreground">
            {dateLabel} {DATE_FORMAT.format(periodEnd)}
          </p>
        )}
      </div>
      <Badge variant="outline">{STATUS_LABELS[summary.status]}</Badge>
    </div>
  );
}

export default async function BillingSection() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/sign-in?callbackUrl=/settings");

  const summary = await getBillingSummary(userId);
  // A valid JWT for a user that no longer exists (e.g. deleted in another tab)
  if (!summary) redirect("/sign-in");

  // Worked out from the period end rather than the cached isPro, which goes stale if a webhook is missed
  const hasPro = computeIsPro(summary.status, summary.currentPeriodEnd, new Date());

  return (
    <ProfileSection
      title="Billing"
      description={hasPro ? "Your DevMind Pro plan" : "Upgrade to Pro for unlimited items, uploads and AI features"}
    >
      {hasPro ? (
        <ProPlanDetails summary={summary} />
      ) : (
        <PlanPicker name={session?.user?.name} email={session?.user?.email} />
      )}
    </ProfileSection>
  );
}
