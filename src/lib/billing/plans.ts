import type { BillingPlan } from "@/generated/prisma/client";
import { BILLING_PLANS } from "@/lib/constants/billing";

const PLANS = Object.keys(BILLING_PLANS) as BillingPlan[];

// Which of our plans a Razorpay plan ID belongs to, or null when it matches neither (or the env vars aren't set)
export function getBillingPlanByPlanId(planId: string | null | undefined): BillingPlan | null {
  if (!planId) return null;
  return PLANS.find((plan) => process.env[BILLING_PLANS[plan].planIdEnv] === planId) ?? null;
}

// The Razorpay plan ID (plan_...) to subscribe a user to
export function getBillingPlanId(plan: BillingPlan): string {
  const envName = BILLING_PLANS[plan].planIdEnv;
  const planId = process.env[envName];
  if (!planId) throw new Error(`${envName} is not set`);
  return planId;
}
