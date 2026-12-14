import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getBillingPlanByPlanId } from "./plans";

describe("getBillingPlanByPlanId", () => {
  beforeEach(() => {
    vi.stubEnv("RAZORPAY_PLAN_ID_MONTHLY", "plan_monthly");
    vi.stubEnv("RAZORPAY_PLAN_ID_YEARLY", "plan_yearly");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("finds the monthly and yearly plans", () => {
    expect(getBillingPlanByPlanId("plan_monthly")).toBe("MONTHLY");
    expect(getBillingPlanByPlanId("plan_yearly")).toBe("YEARLY");
  });

  it("returns null for an unknown plan ID", () => {
    expect(getBillingPlanByPlanId("plan_other")).toBeNull();
  });

  it("returns null for a missing plan ID", () => {
    expect(getBillingPlanByPlanId("")).toBeNull();
    expect(getBillingPlanByPlanId(null)).toBeNull();
    expect(getBillingPlanByPlanId(undefined)).toBeNull();
  });

  it("doesn't match an empty plan ID against an unset env var", () => {
    vi.stubEnv("RAZORPAY_PLAN_ID_YEARLY", "");

    expect(getBillingPlanByPlanId("")).toBeNull();
    expect(getBillingPlanByPlanId("plan_yearly")).toBeNull();
  });
});
