import type { SubscriptionStatus } from "@/generated/prisma/client";

// Razorpay subscription status → our status (see the table in context/features/billing-master-spec.md)
const RAZORPAY_STATUS_MAP: Record<string, SubscriptionStatus> = {
  created: "CREATED",
  // Payment method authorized, first charge not taken yet
  authenticated: "CREATED",
  active: "ACTIVE",
  // Razorpay is retrying a failed charge
  pending: "PENDING",
  halted: "HALTED",
  // The app never pauses subscriptions; treat a dashboard pause like a halt
  paused: "HALTED",
  cancelled: "CANCELLED",
  completed: "COMPLETED",
  // Never authorized before expire_by
  expired: "NONE",
};

export function mapRazorpayStatus(status: string): SubscriptionStatus {
  const mapped = RAZORPAY_STATUS_MAP[status];
  if (mapped) return mapped;
  console.error(`Unknown Razorpay subscription status: ${status}`);
  return "NONE";
}

// Statuses that keep Pro only for the rest of the period already paid for
const ENDING_STATUSES: ReadonlySet<SubscriptionStatus> = new Set(["HALTED", "CANCELLED", "COMPLETED"]);

// cancelAtPeriodEnd: the user cancelled, so Razorpay reports the subscription as active until the period
// ends. Pro then stops at the period end even if the subscription.cancelled webhook never arrives.
export function computeIsPro(
  status: SubscriptionStatus,
  currentPeriodEnd: Date | null,
  now: Date,
  cancelAtPeriodEnd = false,
): boolean {
  const periodRunning = currentPeriodEnd !== null && currentPeriodEnd.getTime() > now.getTime();
  if (status === "ACTIVE" || status === "PENDING") return !cancelAtPeriodEnd || periodRunning;
  if (ENDING_STATUSES.has(status)) return periodRunning;
  return false;
}
