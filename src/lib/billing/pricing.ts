import { BILLING_PLANS } from "@/lib/constants/billing";

const INR_FORMAT = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

// Whole rupees with Indian digit grouping, e.g. ₹5,999
export function formatInr(amount: number): string {
  return `₹${INR_FORMAT.format(amount)}`;
}

export interface YearlySaving {
  amount: number;
  // Rounded down, so it never overstates the saving
  percent: number;
}

// What the yearly plan saves over paying monthly for 12 months
export function getYearlySaving(): YearlySaving {
  const monthlyForAYear = BILLING_PLANS.MONTHLY.priceInr * 12;
  const amount = monthlyForAYear - BILLING_PLANS.YEARLY.priceInr;
  return { amount, percent: Math.floor((amount / monthlyForAYear) * 100) };
}

// The yearly price spread over 12 months, rounded to whole rupees
export function getYearlyMonthlyEquivalent(): number {
  return Math.round(BILLING_PLANS.YEARLY.priceInr / 12);
}
