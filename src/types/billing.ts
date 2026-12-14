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

export interface SyncedSubscription {
  userId: string;
  status: SubscriptionStatus;
  plan: BillingPlan | null;
  currentPeriodEnd: Date | null;
  isPro: boolean;
}
