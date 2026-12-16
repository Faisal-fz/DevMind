import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  checkRateLimit: vi.fn(),
  getSubscriptionState: vi.fn(),
  saveCreatedSubscription: vi.fn(),
  syncSubscription: vi.fn(),
  markCancelAtPeriodEnd: vi.fn(),
  verifySubscriptionSignature: vi.fn(),
  create: vi.fn(),
  fetch: vi.fn(),
  cancel: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  checkRateLimit: mocks.checkRateLimit,
}));
vi.mock("@/lib/db/billing", () => ({
  getSubscriptionState: mocks.getSubscriptionState,
  saveCreatedSubscription: mocks.saveCreatedSubscription,
  syncSubscription: mocks.syncSubscription,
  markCancelAtPeriodEnd: mocks.markCancelAtPeriodEnd,
}));
// Razorpay is never called for real
vi.mock("@/lib/razorpay", () => ({
  getRazorpay: () => ({
    subscriptions: { create: mocks.create, fetch: mocks.fetch, cancel: mocks.cancel },
  }),
  verifySubscriptionSignature: mocks.verifySubscriptionSignature,
}));

import { cancelSubscription, createSubscription, verifySubscriptionPayment } from "./billing";

const GENERIC_ERROR = "Something went wrong. Please try again.";
const SIGNED_OUT_ERROR = "Your session has expired. Please sign in again.";
const DAY_MS = 24 * 60 * 60 * 1000;

const freeState = { razorpaySubscriptionId: null, subscriptionStatus: "NONE", currentPeriodEnd: null };
const leftoverState = {
  razorpaySubscriptionId: "sub_old",
  subscriptionStatus: "CREATED",
  currentPeriodEnd: null,
};

function razorpaySubscription(overrides: Record<string, unknown> = {}) {
  return {
    id: "sub_new",
    plan_id: "plan_monthly",
    status: "created",
    current_end: null,
    notes: { userId: "user-1" },
    ...overrides,
  };
}

beforeEach(() => {
  vi.stubEnv("BILLING_ENABLED", "true");
  vi.stubEnv("RAZORPAY_PLAN_ID_MONTHLY", "plan_monthly");
  vi.stubEnv("RAZORPAY_PLAN_ID_YEARLY", "plan_yearly");
  mocks.auth.mockResolvedValue({ user: { id: "user-1" } });
  mocks.checkRateLimit.mockResolvedValue({ success: true, remaining: 4, reset: 0 });
  mocks.getSubscriptionState.mockResolvedValue(freeState);
  mocks.saveCreatedSubscription.mockResolvedValue(true);
  mocks.create.mockResolvedValue(razorpaySubscription());
  mocks.cancel.mockResolvedValue(razorpaySubscription({ status: "cancelled" }));
  mocks.verifySubscriptionSignature.mockReturnValue(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("createSubscription", () => {
  it("rejects an invalid plan before checking the session", async () => {
    await expect(createSubscription({ plan: "WEEKLY" })).resolves.toEqual({
      success: false,
      error: "Choose the monthly or yearly plan.",
    });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it.each([undefined, "false"])(
    "refuses to start a checkout while BILLING_ENABLED is %s",
    async (value) => {
      vi.stubEnv("BILLING_ENABLED", value);

      await expect(createSubscription({ plan: "MONTHLY" })).resolves.toEqual({
        success: false,
        error: "Billing isn't available yet.",
      });
      expect(mocks.auth).not.toHaveBeenCalled();
      expect(mocks.create).not.toHaveBeenCalled();
    },
  );

  it("returns the signed-out error without a session", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(createSubscription({ plan: "MONTHLY" })).resolves.toEqual({
      success: false,
      error: SIGNED_OUT_ERROR,
    });
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
  });

  it("is rate limited per user before reading the database", async () => {
    mocks.checkRateLimit.mockResolvedValue({ success: false, remaining: 0, reset: Date.now() + 30_000 });

    const result = await createSubscription({ plan: "MONTHLY" });

    expect(mocks.checkRateLimit).toHaveBeenCalledWith("billing", "user-1");
    expect(result).toMatchObject({ success: false, rateLimited: true });
    expect(result.error).toMatch(/Too many attempts/);
    expect(mocks.getSubscriptionState).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("returns the signed-out error when the user no longer exists", async () => {
    mocks.getSubscriptionState.mockResolvedValue(null);

    await expect(createSubscription({ plan: "MONTHLY" })).resolves.toEqual({
      success: false,
      error: SIGNED_OUT_ERROR,
    });
  });

  it("refuses a user who already has Pro", async () => {
    mocks.getSubscriptionState.mockResolvedValue({
      razorpaySubscriptionId: "sub_1",
      subscriptionStatus: "ACTIVE",
      currentPeriodEnd: new Date(Date.now() + 10 * DAY_MS),
    });

    await expect(createSubscription({ plan: "YEARLY" })).resolves.toEqual({
      success: false,
      error: "You already have Pro.",
    });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  describe("after a payment failed for good", () => {
    const haltedState = {
      razorpaySubscriptionId: "sub_old",
      subscriptionStatus: "HALTED",
      currentPeriodEnd: new Date(Date.now() - DAY_MS),
      cancelAtPeriodEnd: false,
    };
    const endedState = { ...haltedState, subscriptionStatus: "CANCELLED" };

    beforeEach(() => {
      mocks.getSubscriptionState.mockResolvedValueOnce(haltedState).mockResolvedValueOnce(endedState);
      mocks.fetch.mockResolvedValue(razorpaySubscription({ id: "sub_old", status: "halted" }));
      mocks.syncSubscription
        .mockResolvedValueOnce({ status: "HALTED", isPro: false })
        .mockResolvedValueOnce({ status: "CANCELLED", isPro: false });
    });

    it("ends the halted subscription before starting a new one", async () => {
      await expect(createSubscription({ plan: "YEARLY" })).resolves.toEqual({
        success: true,
        data: { subscriptionId: "sub_new" },
      });
      expect(mocks.cancel).toHaveBeenCalledTimes(1);
      expect(mocks.cancel).toHaveBeenCalledWith("sub_old", false);
      expect(mocks.syncSubscription).toHaveBeenLastCalledWith(
        expect.objectContaining({ id: "sub_old", status: "cancelled" }),
        expect.any(Date),
      );
      expect(mocks.cancel.mock.invocationCallOrder[0]).toBeLessThan(
        mocks.create.mock.invocationCallOrder[0],
      );
      // Saved over the state after ending the old one, or the save would always lose
      expect(mocks.saveCreatedSubscription).toHaveBeenCalledWith("user-1", endedState, {
        id: "sub_new",
        plan: "YEARLY",
      });
    });

    it("doesn't cancel it when a later charge has gone through", async () => {
      mocks.syncSubscription.mockReset();
      mocks.syncSubscription.mockResolvedValue({ status: "ACTIVE", isPro: true });

      const result = await createSubscription({ plan: "MONTHLY" });

      expect(result).toEqual({ success: false, error: "You already have Pro." });
      expect(mocks.cancel).not.toHaveBeenCalled();
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("doesn't start a new one when the old one can't be cancelled", async () => {
      mocks.cancel.mockRejectedValue(new Error("Razorpay down"));

      const result = await createSubscription({ plan: "MONTHLY" });

      expect(result).toEqual({ success: false, error: GENERIC_ERROR });
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("stops when the saved subscription changed meanwhile", async () => {
      mocks.syncSubscription.mockReset();
      mocks.syncSubscription.mockResolvedValue(null);

      const result = await createSubscription({ plan: "MONTHLY" });

      expect(result.error).toBe("Checkout was started somewhere else. Please try again.");
      expect(mocks.cancel).not.toHaveBeenCalled();
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("carries on when Razorpay doesn't know the old subscription", async () => {
      mocks.fetch.mockRejectedValue({
        statusCode: 400,
        error: { description: "The id provided does not exist" },
      });

      const result = await createSubscription({ plan: "MONTHLY" });

      expect(result.success).toBe(true);
      expect(mocks.cancel).not.toHaveBeenCalled();
    });

    it("refuses while a paid period is still running", async () => {
      mocks.getSubscriptionState.mockReset();
      mocks.getSubscriptionState.mockResolvedValue({
        ...haltedState,
        currentPeriodEnd: new Date(Date.now() + DAY_MS),
      });

      const result = await createSubscription({ plan: "MONTHLY" });

      expect(result.error).toBe("You already have Pro.");
      expect(mocks.cancel).not.toHaveBeenCalled();
    });
  });

  it("refuses while a scheduled cancellation's period is still running", async () => {
    mocks.getSubscriptionState.mockResolvedValue({
      razorpaySubscriptionId: "sub_1",
      subscriptionStatus: "ACTIVE",
      currentPeriodEnd: new Date(Date.now() + 10 * DAY_MS),
      cancelAtPeriodEnd: true,
    });

    await expect(createSubscription({ plan: "MONTHLY" })).resolves.toEqual({
      success: false,
      error: "You already have Pro.",
    });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("allows a new subscription once a scheduled cancellation's period ended without a webhook", async () => {
    const state = {
      razorpaySubscriptionId: "sub_1",
      subscriptionStatus: "ACTIVE",
      currentPeriodEnd: new Date(Date.now() - DAY_MS),
      cancelAtPeriodEnd: true,
    };
    mocks.getSubscriptionState.mockResolvedValue(state);

    await expect(createSubscription({ plan: "MONTHLY" })).resolves.toEqual({
      success: true,
      data: { subscriptionId: "sub_new" },
    });
    // The old subscription isn't a leftover checkout, so it isn't fetched or cancelled again
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.cancel).not.toHaveBeenCalled();
    expect(mocks.saveCreatedSubscription).toHaveBeenCalledWith("user-1", state, {
      id: "sub_new",
      plan: "MONTHLY",
    });
  });

  it("refuses a cancelled subscription that hasn't ended yet", async () => {
    mocks.getSubscriptionState.mockResolvedValue({
      razorpaySubscriptionId: "sub_1",
      subscriptionStatus: "CANCELLED",
      currentPeriodEnd: new Date(Date.now() + DAY_MS),
    });

    const result = await createSubscription({ plan: "MONTHLY" });

    expect(result.error).toBe("You already have Pro.");
  });

  it("lets a user whose cancelled subscription has ended subscribe again", async () => {
    const previous = {
      razorpaySubscriptionId: "sub_1",
      subscriptionStatus: "CANCELLED",
      currentPeriodEnd: new Date(Date.now() - DAY_MS),
    };
    mocks.getSubscriptionState.mockResolvedValue(previous);

    const result = await createSubscription({ plan: "MONTHLY" });

    expect(result).toEqual({ success: true, data: { subscriptionId: "sub_new" } });
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.saveCreatedSubscription).toHaveBeenCalledWith("user-1", previous, {
      id: "sub_new",
      plan: "MONTHLY",
    });
  });

  it("creates the subscription and saves it", async () => {
    const result = await createSubscription({ plan: "YEARLY" });

    expect(result).toEqual({ success: true, data: { subscriptionId: "sub_new" } });
    expect(mocks.create).toHaveBeenCalledWith({
      plan_id: "plan_yearly",
      total_count: 10,
      customer_notify: true,
      notes: { userId: "user-1" },
    });
    expect(mocks.saveCreatedSubscription).toHaveBeenCalledWith("user-1", freeState, {
      id: "sub_new",
      plan: "YEARLY",
    });
    expect(mocks.cancel).not.toHaveBeenCalled();
  });

  it("uses the monthly plan's billing cycle count", async () => {
    await createSubscription({ plan: "MONTHLY" });

    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ plan_id: "plan_monthly", total_count: 120 }),
    );
  });

  it("cancels an unpaid leftover subscription before creating a new one", async () => {
    mocks.getSubscriptionState.mockResolvedValue(leftoverState);
    mocks.fetch.mockResolvedValue(razorpaySubscription({ id: "sub_old", status: "created" }));

    const result = await createSubscription({ plan: "MONTHLY" });

    expect(result).toEqual({ success: true, data: { subscriptionId: "sub_new" } });
    expect(mocks.fetch).toHaveBeenCalledWith("sub_old");
    expect(mocks.cancel).toHaveBeenCalledWith("sub_old", false);
    expect(mocks.cancel.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.create.mock.invocationCallOrder[0],
    );
    expect(mocks.saveCreatedSubscription).toHaveBeenCalledWith("user-1", leftoverState, {
      id: "sub_new",
      plan: "MONTHLY",
    });
  });

  it("carries on when another request cancelled the leftover first", async () => {
    mocks.getSubscriptionState.mockResolvedValue(leftoverState);
    mocks.fetch
      .mockResolvedValueOnce(razorpaySubscription({ id: "sub_old", status: "created" }))
      .mockResolvedValueOnce(razorpaySubscription({ id: "sub_old", status: "cancelled" }));
    mocks.cancel.mockRejectedValueOnce({
      statusCode: 400,
      error: { description: "Subscription is not cancellable in cancelled status." },
    });

    const result = await createSubscription({ plan: "MONTHLY" });

    expect(result).toEqual({ success: true, data: { subscriptionId: "sub_new" } });
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
    expect(mocks.create).toHaveBeenCalled();
  });

  it("stops when the leftover can't be cancelled and is still live", async () => {
    mocks.getSubscriptionState.mockResolvedValue(leftoverState);
    mocks.fetch.mockResolvedValue(razorpaySubscription({ id: "sub_old", status: "created" }));
    mocks.cancel.mockRejectedValueOnce({ statusCode: 500, error: { description: "Server error" } });

    const result = await createSubscription({ plan: "MONTHLY" });

    expect(result).toEqual({ success: false, error: GENERIC_ERROR });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("carries on when the leftover subscription has already ended", async () => {
    mocks.getSubscriptionState.mockResolvedValue(leftoverState);
    mocks.fetch.mockResolvedValue(razorpaySubscription({ id: "sub_old", status: "cancelled" }));

    const result = await createSubscription({ plan: "MONTHLY" });

    expect(result.success).toBe(true);
    expect(mocks.cancel).not.toHaveBeenCalled();
  });

  it("carries on when Razorpay can't find the leftover subscription", async () => {
    mocks.getSubscriptionState.mockResolvedValue(leftoverState);
    mocks.fetch.mockRejectedValue({
      statusCode: 400,
      error: { code: "BAD_REQUEST_ERROR", description: "The id provided does not exist" },
    });

    const result = await createSubscription({ plan: "MONTHLY" });

    expect(result.success).toBe(true);
    expect(mocks.cancel).not.toHaveBeenCalled();
    expect(mocks.create).toHaveBeenCalled();
  });

  it("saves a leftover subscription that was paid for instead of starting another", async () => {
    mocks.getSubscriptionState.mockResolvedValue(leftoverState);
    const paid = razorpaySubscription({ id: "sub_old", status: "active", current_end: 1_900_000_000 });
    mocks.fetch.mockResolvedValue(paid);
    mocks.syncSubscription.mockResolvedValue({ userId: "user-1", status: "ACTIVE", isPro: true });

    const result = await createSubscription({ plan: "MONTHLY" });

    expect(result).toEqual({ success: false, error: "You already have Pro." });
    expect(mocks.syncSubscription).toHaveBeenCalledWith(
      expect.objectContaining({ id: "sub_old", status: "active" }),
      expect.any(Date),
    );
    expect(mocks.cancel).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("asks the user to wait while a leftover payment is still being processed", async () => {
    mocks.getSubscriptionState.mockResolvedValue(leftoverState);
    mocks.fetch.mockResolvedValue(razorpaySubscription({ id: "sub_old", status: "authenticated" }));
    mocks.syncSubscription.mockResolvedValue({ userId: "user-1", status: "CREATED", isPro: false });

    const result = await createSubscription({ plan: "MONTHLY" });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/still being processed/);
    expect(mocks.cancel).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("cancels the new subscription when another request saved one first", async () => {
    mocks.saveCreatedSubscription.mockResolvedValue(false);

    const result = await createSubscription({ plan: "MONTHLY" });

    expect(result).toEqual({
      success: false,
      error: "Checkout was started somewhere else. Please try again.",
    });
    expect(mocks.cancel).toHaveBeenCalledWith("sub_new", false);
  });

  it("still reports the lost race when cancelling the new subscription fails", async () => {
    mocks.saveCreatedSubscription.mockResolvedValue(false);
    mocks.cancel.mockRejectedValue(new Error("Razorpay down"));

    const result = await createSubscription({ plan: "MONTHLY" });

    expect(result.error).toBe("Checkout was started somewhere else. Please try again.");
  });

  it("returns the generic error when Razorpay fails", async () => {
    mocks.create.mockRejectedValue({ statusCode: 500, error: { description: "Server error" } });

    await expect(createSubscription({ plan: "MONTHLY" })).resolves.toEqual({
      success: false,
      error: GENERIC_ERROR,
    });
    expect(mocks.saveCreatedSubscription).not.toHaveBeenCalled();
  });

  it("returns the generic error when the plan ID isn't configured", async () => {
    vi.stubEnv("RAZORPAY_PLAN_ID_MONTHLY", "");

    await expect(createSubscription({ plan: "MONTHLY" })).resolves.toEqual({
      success: false,
      error: GENERIC_ERROR,
    });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("returns the generic error when fetching the leftover subscription fails", async () => {
    mocks.getSubscriptionState.mockResolvedValue(leftoverState);
    mocks.fetch.mockRejectedValue(new Error("network down"));

    const result = await createSubscription({ plan: "MONTHLY" });

    expect(result).toEqual({ success: false, error: GENERIC_ERROR });
    expect(mocks.create).not.toHaveBeenCalled();
  });
});

describe("verifySubscriptionPayment", () => {
  const payment = { paymentId: "pay_1", subscriptionId: "sub_1", signature: "sig_1" };
  const savedState = { razorpaySubscriptionId: "sub_1", subscriptionStatus: "CREATED", currentPeriodEnd: null };

  beforeEach(() => {
    mocks.getSubscriptionState.mockResolvedValue(savedState);
    mocks.fetch.mockResolvedValue(
      razorpaySubscription({ id: "sub_1", status: "active", current_end: 1_900_000_000 }),
    );
    mocks.syncSubscription.mockResolvedValue({
      userId: "user-1",
      status: "ACTIVE",
      plan: "MONTHLY",
      currentPeriodEnd: new Date(1_900_000_000 * 1000),
      isPro: true,
    });
  });

  it("rejects invalid input before checking the session", async () => {
    await expect(verifySubscriptionPayment({ ...payment, signature: "" })).resolves.toEqual({
      success: false,
      error: "We couldn't verify your payment.",
    });
    expect(mocks.auth).not.toHaveBeenCalled();
  });

  it("returns the signed-out error without a session", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(verifySubscriptionPayment(payment)).resolves.toEqual({
      success: false,
      error: SIGNED_OUT_ERROR,
    });
    expect(mocks.verifySubscriptionSignature).not.toHaveBeenCalled();
  });

  it("refuses a subscription that isn't the user's saved one", async () => {
    mocks.getSubscriptionState.mockResolvedValue({ ...savedState, razorpaySubscriptionId: "sub_other" });

    await expect(verifySubscriptionPayment(payment)).resolves.toEqual({
      success: false,
      error: "This payment doesn't match your subscription.",
    });
    expect(mocks.verifySubscriptionSignature).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.syncSubscription).not.toHaveBeenCalled();
  });

  it("refuses a user with no subscription saved", async () => {
    mocks.getSubscriptionState.mockResolvedValue(freeState);

    const result = await verifySubscriptionPayment(payment);

    expect(result.error).toBe("This payment doesn't match your subscription.");
  });

  it("rejects a bad signature without syncing", async () => {
    mocks.verifySubscriptionSignature.mockReturnValue(false);

    await expect(verifySubscriptionPayment(payment)).resolves.toEqual({
      success: false,
      error: "We couldn't verify your payment.",
    });
    expect(mocks.verifySubscriptionSignature).toHaveBeenCalledWith(payment);
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.syncSubscription).not.toHaveBeenCalled();
  });

  it("returns the generic error when fetching from Razorpay fails", async () => {
    mocks.fetch.mockRejectedValue(new Error("network down"));

    await expect(verifySubscriptionPayment(payment)).resolves.toEqual({
      success: false,
      error: GENERIC_ERROR,
    });
    expect(mocks.syncSubscription).not.toHaveBeenCalled();
  });

  it("returns the generic error when the sync saves nothing", async () => {
    mocks.syncSubscription.mockResolvedValue(null);

    await expect(verifySubscriptionPayment(payment)).resolves.toEqual({
      success: false,
      error: GENERIC_ERROR,
    });
  });

  it("syncs what Razorpay reports and returns the new plan state", async () => {
    const result = await verifySubscriptionPayment(payment);

    expect(result).toEqual({ success: true, data: { isPro: true, status: "ACTIVE" } });
    expect(mocks.fetch).toHaveBeenCalledWith("sub_1");
    expect(mocks.syncSubscription).toHaveBeenCalledWith({
      id: "sub_1",
      plan_id: "plan_monthly",
      status: "active",
      current_end: 1_900_000_000,
      notes: { userId: "user-1" },
    });
  });

  it("reports a subscription Razorpay hasn't activated yet", async () => {
    mocks.syncSubscription.mockResolvedValue({ userId: "user-1", status: "CREATED", isPro: false });

    await expect(verifySubscriptionPayment(payment)).resolves.toEqual({
      success: true,
      data: { isPro: false, status: "CREATED" },
    });
  });
});

describe("cancelSubscription", () => {
  const periodEnd = new Date("2027-01-14T12:00:00Z");
  const activeState = {
    razorpaySubscriptionId: "sub_1",
    subscriptionStatus: "ACTIVE",
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: false,
  };

  beforeEach(() => {
    mocks.getSubscriptionState.mockResolvedValue(activeState);
    mocks.cancel.mockResolvedValue(razorpaySubscription({ id: "sub_1", status: "active" }));
    mocks.markCancelAtPeriodEnd.mockResolvedValue(true);
  });

  it("returns the signed-out error without a session", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(cancelSubscription()).resolves.toEqual({ success: false, error: SIGNED_OUT_ERROR });
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    expect(mocks.cancel).not.toHaveBeenCalled();
  });

  it("is rate limited per user before reading the database", async () => {
    mocks.checkRateLimit.mockResolvedValue({ success: false, remaining: 0, reset: Date.now() + 30_000 });

    const result = await cancelSubscription();

    expect(mocks.checkRateLimit).toHaveBeenCalledWith("billing", "user-1");
    expect(result).toMatchObject({ success: false, rateLimited: true });
    expect(result.error).toMatch(/Too many attempts/);
    expect(mocks.getSubscriptionState).not.toHaveBeenCalled();
    expect(mocks.cancel).not.toHaveBeenCalled();
  });

  it("returns the signed-out error when the user no longer exists", async () => {
    mocks.getSubscriptionState.mockResolvedValue(null);

    await expect(cancelSubscription()).resolves.toEqual({ success: false, error: SIGNED_OUT_ERROR });
  });

  it.each([
    ["no subscription", { ...freeState, cancelAtPeriodEnd: false }],
    ["an unpaid subscription", { ...leftoverState, cancelAtPeriodEnd: false }],
    ["an already cancelled subscription", { ...activeState, subscriptionStatus: "CANCELLED" }],
    ["a completed subscription", { ...activeState, subscriptionStatus: "COMPLETED" }],
  ])("refuses %s without calling Razorpay", async (_label, state) => {
    mocks.getSubscriptionState.mockResolvedValue(state);

    await expect(cancelSubscription()).resolves.toEqual({
      success: false,
      error: "You don't have an active subscription to cancel.",
    });
    expect(mocks.cancel).not.toHaveBeenCalled();
  });

  it("refuses when a cancellation is already scheduled", async () => {
    mocks.getSubscriptionState.mockResolvedValue({ ...activeState, cancelAtPeriodEnd: true });

    await expect(cancelSubscription()).resolves.toEqual({
      success: false,
      error: "Your subscription is already set to cancel.",
    });
    expect(mocks.cancel).not.toHaveBeenCalled();
  });

  it("returns the generic error and saves nothing when Razorpay fails", async () => {
    mocks.cancel.mockRejectedValue(new Error("Razorpay down"));

    await expect(cancelSubscription()).resolves.toEqual({ success: false, error: GENERIC_ERROR });
    expect(mocks.markCancelAtPeriodEnd).not.toHaveBeenCalled();
  });

  it("returns the generic error when the subscription changed before it was flagged", async () => {
    mocks.markCancelAtPeriodEnd.mockResolvedValue(false);

    await expect(cancelSubscription()).resolves.toEqual({ success: false, error: GENERIC_ERROR });
  });

  it("cancels an active subscription at the end of the period", async () => {
    await expect(cancelSubscription()).resolves.toEqual({
      success: true,
      data: { currentPeriodEnd: periodEnd.toISOString() },
    });
    expect(mocks.cancel).toHaveBeenCalledWith("sub_1", true);
    expect(mocks.markCancelAtPeriodEnd).toHaveBeenCalledWith("user-1", "sub_1");
  });

  describe.each([
    ["PENDING", "pending"],
    ["HALTED", "halted"],
    // Updating the card makes Razorpay active again, but the sync keeps it halted until it's paid
    ["HALTED", "active"],
  ])("after a failed renewal (saved %s, %s at Razorpay)", (subscriptionStatus, razorpayStatus) => {
    beforeEach(() => {
      mocks.getSubscriptionState.mockResolvedValue({ ...activeState, subscriptionStatus });
      mocks.fetch.mockResolvedValue(razorpaySubscription({ id: "sub_1", status: razorpayStatus }));
      mocks.syncSubscription.mockResolvedValueOnce({ status: subscriptionStatus, currentPeriodEnd: periodEnd });
      mocks.syncSubscription.mockResolvedValue({ status: "CANCELLED", currentPeriodEnd: periodEnd });
    });

    it("cancels right away and saves it", async () => {
      await expect(cancelSubscription()).resolves.toEqual({
        success: true,
        data: { currentPeriodEnd: periodEnd.toISOString() },
      });
      expect(mocks.cancel).toHaveBeenCalledTimes(1);
      expect(mocks.cancel).toHaveBeenCalledWith("sub_1", false);
      expect(mocks.syncSubscription).toHaveBeenCalledWith(
        expect.objectContaining({ id: "sub_1", status: "cancelled" }),
      );
      expect(mocks.markCancelAtPeriodEnd).not.toHaveBeenCalled();
    });

    it("cancels at the end of the period when a later charge has gone through", async () => {
      const renewedEnd = new Date("2027-02-14T12:00:00Z");
      mocks.fetch.mockResolvedValue(razorpaySubscription({ id: "sub_1", status: "active" }));
      mocks.syncSubscription.mockReset();
      mocks.syncSubscription.mockResolvedValue({ status: "ACTIVE", currentPeriodEnd: renewedEnd });

      await expect(cancelSubscription()).resolves.toEqual({
        success: true,
        data: { currentPeriodEnd: renewedEnd.toISOString() },
      });
      expect(mocks.cancel).toHaveBeenCalledTimes(1);
      expect(mocks.cancel).toHaveBeenCalledWith("sub_1", true);
      expect(mocks.markCancelAtPeriodEnd).toHaveBeenCalledWith("user-1", "sub_1");
    });

    it("returns the generic error and saves nothing when Razorpay can't cancel", async () => {
      mocks.cancel.mockRejectedValue(new Error("Razorpay down"));

      await expect(cancelSubscription()).resolves.toEqual({ success: false, error: GENERIC_ERROR });
      expect(mocks.syncSubscription).not.toHaveBeenCalledWith(
        expect.objectContaining({ status: "cancelled" }),
      );
    });

    it("cancels nothing when the saved subscription changed meanwhile", async () => {
      mocks.syncSubscription.mockReset();
      mocks.syncSubscription.mockResolvedValue(null);

      await expect(cancelSubscription()).resolves.toEqual({ success: false, error: GENERIC_ERROR });
      expect(mocks.cancel).not.toHaveBeenCalled();
    });

    it("returns the generic error when the cancellation couldn't be saved", async () => {
      mocks.syncSubscription.mockResolvedValue(null);

      await expect(cancelSubscription()).resolves.toEqual({ success: false, error: GENERIC_ERROR });
      expect(mocks.cancel).toHaveBeenCalledWith("sub_1", false);
    });
  });
});
