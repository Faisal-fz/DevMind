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
  cancelAtPeriodEnd: boolean;
  // Razorpay's page for updating the payment method; only looked up while payment has failed (HALTED)
  shortUrl: string | null;
}

// The fields the billing actions read before changing a user's subscription
export interface SubscriptionState {
  razorpaySubscriptionId: string | null;
  subscriptionStatus: SubscriptionStatus;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
}

export interface BillingResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  rateLimited?: boolean;
}

export type CreateSubscriptionResult = BillingResult<{ subscriptionId: string }>;

// currentPeriodEnd is an ISO date: Pro lasts until then
export type CancelSubscriptionResult = BillingResult<{ currentPeriodEnd: string | null }>;

export type VerifySubscriptionPaymentResult = BillingResult<{
  isPro: boolean;
  status: SubscriptionStatus;
}>;

// The parts of a Razorpay webhook body the webhook reads; everything below `event` is unchecked JSON
export interface RazorpayWebhookPayload {
  event: string;
  payload?: {
    subscription?: {
      entity?: { id?: unknown };
    };
  };
}

// "duplicate": already handled; "ignored": not an event the webhook acts on
export type WebhookEventResult = "handled" | "duplicate" | "ignored";

export interface SyncedSubscription {
  userId: string;
  status: SubscriptionStatus;
  plan: BillingPlan | null;
  currentPeriodEnd: Date | null;
  isPro: boolean;
}
