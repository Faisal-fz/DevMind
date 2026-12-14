import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getBillingPlanByPlanId, getBillingPlanId } from "./plans";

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

describe("getBillingPlanId", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns the Razorpay plan ID for each plan", () => {
    vi.stubEnv("RAZORPAY_PLAN_ID_MONTHLY", "plan_monthly");
    vi.stubEnv("RAZORPAY_PLAN_ID_YEARLY", "plan_yearly");

    expect(getBillingPlanId("MONTHLY")).toBe("plan_monthly");
    expect(getBillingPlanId("YEARLY")).toBe("plan_yearly");
  });

  it("throws naming the env var when it isn't set", () => {
    vi.stubEnv("RAZORPAY_PLAN_ID_MONTHLY", "");

    expect(() => getBillingPlanId("MONTHLY")).toThrow("RAZORPAY_PLAN_ID_MONTHLY is not set");
  });
});
