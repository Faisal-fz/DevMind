import type { SubscriptionStatus } from "@/generated/prisma/client";

// Razorpay subscription status → our status (see the table in context/features/billing-spec-files/billing-master-spec.md)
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

export function computeIsPro(
  status: SubscriptionStatus,
  currentPeriodEnd: Date | null,
  now: Date,
): boolean {
  if (status === "ACTIVE" || status === "PENDING") return true;
  if (ENDING_STATUSES.has(status)) {
    return currentPeriodEnd !== null && currentPeriodEnd.getTime() > now.getTime();
  }
  return false;
}
