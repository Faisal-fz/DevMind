import { computeIsPro } from "@/lib/billing/status";
import type { SubscriptionState } from "@/types/billing";

export type ProAccessFields = Pick<
  SubscriptionState,
  "subscriptionStatus" | "currentPeriodEnd" | "cancelAtPeriodEnd"
>;

// Free-tier limits only apply when this is exactly "true", so development stays unrestricted
export function isGatingEnabled(): boolean {
  return process.env.PRO_GATING_ENABLED === "true";
}

// Billing (the settings section and new checkouts) only shows when this is exactly "true",
// so production can run before Razorpay Live mode is ready
export function isBillingEnabled(): boolean {
  return process.env.BILLING_ENABLED === "true";
}

// AI features only work when this is exactly "true". Without Pro gating everyone could use them,
// so production keeps this off until gating is on.
export function isAiEnabled(): boolean {
  return process.env.AI_ENABLED === "true";
}

// Every access check goes through this rather than the cached isPro column, which isn't cleared
// when a period ends without a webhook. Same rule as the Billing section in settings.
export function hasProAccess(user: ProAccessFields, now: Date = new Date()): boolean {
  return computeIsPro(user.subscriptionStatus, user.currentPeriodEnd, now, user.cancelAtPeriodEnd);
}
