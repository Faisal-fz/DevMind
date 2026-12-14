import type { BillingPlan } from "@/generated/prisma/client";

export interface BillingPlanInfo {
  label: string;
  // Display price in rupees; the amount Razorpay charges is set on the plan in its dashboard and must match
  priceInr: number;
  interval: "month" | "year";
  // Env var holding the Razorpay plan ID (plan_...)
  planIdEnv: "RAZORPAY_PLAN_ID_MONTHLY" | "RAZORPAY_PLAN_ID_YEARLY";
}

// Billing cycles Razorpay charges before the subscription completes (it requires a count). Both come to
// 10 years, well under Razorpay's maximum subscription length (30 years in its Dashboard guide, 100 in the API docs).
export const SUBSCRIPTION_TOTAL_COUNT: Record<BillingPlan, number> = {
  MONTHLY: 120,
  YEARLY: 10,
};

export const BILLING_PLANS: Record<BillingPlan, BillingPlanInfo> = {
  MONTHLY: {
    label: "Monthly",
    priceInr: 699,
    interval: "month",
    planIdEnv: "RAZORPAY_PLAN_ID_MONTHLY",
  },
  YEARLY: {
    label: "Yearly",
    priceInr: 5999,
    interval: "year",
    planIdEnv: "RAZORPAY_PLAN_ID_YEARLY",
  },
};
