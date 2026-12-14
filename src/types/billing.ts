import type { BillingPlan, SubscriptionStatus } from "@/generated/prisma/client";

// The fields of a Razorpay subscription entity that billing sync reads
export interface RazorpaySubscriptionEntity {
  id: string;
  plan_id: string;
  status: string;
  // Unix seconds; null until the first charge
  current_end: number | null;
  // Razorpay sends an empty array instead of an object when there are no notes
  notes?: Record<string, unknown> | unknown[] | null;
}

// What the settings page shows about a user's plan
export interface BillingSummary {
  status: SubscriptionStatus;
  plan: BillingPlan | null;
  currentPeriodEnd: Date | null;
  isPro: boolean;
}

// The fields createSubscription reads before replacing a user's subscription
export interface SubscriptionState {
  razorpaySubscriptionId: string | null;
  subscriptionStatus: SubscriptionStatus;
  currentPeriodEnd: Date | null;
}

export interface BillingResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  rateLimited?: boolean;
}

export type CreateSubscriptionResult = BillingResult<{ subscriptionId: string }>;

export type VerifySubscriptionPaymentResult = BillingResult<{
  isPro: boolean;
  status: SubscriptionStatus;
}>;

export interface SyncedSubscription {
  userId: string;
  status: SubscriptionStatus;
  plan: BillingPlan | null;
  currentPeriodEnd: Date | null;
  isPro: boolean;
}
