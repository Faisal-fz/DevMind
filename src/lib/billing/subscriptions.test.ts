import { describe, expect, it } from "vitest";
import {
  getLeftoverSubscriptionAction,
  isRazorpayNotFoundError,
  toSubscriptionEntity,
} from "./subscriptions";

describe("toSubscriptionEntity", () => {
  const base = { id: "sub_1", plan_id: "plan_monthly", status: "active" };

  it("keeps only the fields billing sync reads", () => {
    expect(
      toSubscriptionEntity({
        ...base,
        current_end: 1_800_000_000,
        notes: { userId: "user-1" },
        // Extra fields from the SDK are dropped
        ...({ short_url: "https://rzp.io/i/x", paid_count: 1 } as object),
      }),
    ).toEqual({ ...base, current_end: 1_800_000_000, notes: { userId: "user-1" } });
  });

  it("defaults a missing current_end to null", () => {
    expect(toSubscriptionEntity(base).current_end).toBeNull();
    expect(toSubscriptionEntity({ ...base, current_end: null }).current_end).toBeNull();
  });

  it("keeps the empty array Razorpay sends for no notes", () => {
    expect(toSubscriptionEntity({ ...base, notes: [] }).notes).toEqual([]);
  });

  it("drops notes that aren't an object or array", () => {
    expect(toSubscriptionEntity({ ...base, notes: "oops" }).notes).toBeNull();
    expect(toSubscriptionEntity({ ...base, notes: undefined }).notes).toBeNull();
  });
});

describe("isRazorpayNotFoundError", () => {
  it("matches a 404", () => {
    expect(isRazorpayNotFoundError({ statusCode: 404, error: {} })).toBe(true);
  });

  it("matches Razorpay's 400 for an unknown ID", () => {
    expect(
      isRazorpayNotFoundError({
        statusCode: 400,
        error: { code: "BAD_REQUEST_ERROR", description: "The id provided does not exist" },
      }),
    ).toBe(true);
  });

  it("accepts a status code given as a string", () => {
    expect(isRazorpayNotFoundError({ statusCode: "404" })).toBe(true);
  });

  it("doesn't match other errors", () => {
    expect(
      isRazorpayNotFoundError({
        statusCode: 400,
        error: { code: "BAD_REQUEST_ERROR", description: "Subscription is not cancellable" },
      }),
    ).toBe(false);
    expect(isRazorpayNotFoundError({ statusCode: 500, error: { description: "does not exist" } })).toBe(
      false,
    );
    expect(isRazorpayNotFoundError(new Error("network down"))).toBe(false);
    expect(isRazorpayNotFoundError(null)).toBe(false);
    expect(isRazorpayNotFoundError("not found")).toBe(false);
  });
});

describe("getLeftoverSubscriptionAction", () => {
  it("cancels a subscription nobody has paid for", () => {
    expect(getLeftoverSubscriptionAction("created")).toBe("cancel");
  });

  it.each(["cancelled", "expired", "completed"])("ignores one that has ended (%s)", (status) => {
    expect(getLeftoverSubscriptionAction(status)).toBe("ignore");
  });

  it.each(["authenticated", "active", "pending", "halted", "paused", "something-new"])(
    "keeps one that has been paid for or may still charge (%s)",
    (status) => {
      expect(getLeftoverSubscriptionAction(status)).toBe("keep");
    },
  );
});
