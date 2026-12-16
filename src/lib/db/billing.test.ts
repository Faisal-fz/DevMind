import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  userUpdateMany: vi.fn(),
  invoicesAll: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: mocks.userFindUnique, updateMany: mocks.userUpdateMany } },
}));
// Razorpay is never called for real
vi.mock("@/lib/razorpay", () => ({
  getWebhookRazorpay: () => ({ invoices: { all: mocks.invoicesAll } }),
}));

import type { RazorpaySubscriptionEntity } from "@/types/billing";
import {
  getBillingSummary,
  getSubscriptionState,
  markCancelAtPeriodEnd,
  saveCreatedSubscription,
  syncSubscription,
} from "./billing";

const now = new Date("2026-12-14T12:00:00Z");
const futureEnd = Math.floor(new Date("2027-01-14T12:00:00Z").getTime() / 1000);
const pastEnd = Math.floor(new Date("2026-11-14T12:00:00Z").getTime() / 1000);

function entity(overrides: Partial<RazorpaySubscriptionEntity> = {}): RazorpaySubscriptionEntity {
  return {
    id: "sub_1",
    plan_id: "plan_monthly",
    status: "active",
    current_end: futureEnd,
    notes: { userId: "user-1" },
    ...overrides,
  };
}

const savedOwner = {
  id: "user-1",
  razorpaySubscriptionId: "sub_1",
  subscriptionStatus: "ACTIVE",
  currentPeriodEnd: null,
};
const ownerSelect = {
  id: true,
  razorpaySubscriptionId: true,
  subscriptionStatus: true,
  currentPeriodEnd: true,
};
const toDate = (seconds: number) => new Date(seconds * 1000);

describe("syncSubscription", () => {
  beforeEach(() => {
    vi.stubEnv("RAZORPAY_PLAN_ID_MONTHLY", "plan_monthly");
    vi.stubEnv("RAZORPAY_PLAN_ID_YEARLY", "plan_yearly");
    mocks.userUpdateMany.mockResolvedValue({ count: 1 });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("writes the subscription to the user it's saved on", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(savedOwner);

    await expect(syncSubscription(entity(), now)).resolves.toEqual({
      userId: "user-1",
      status: "ACTIVE",
      plan: "MONTHLY",
      currentPeriodEnd: new Date(futureEnd * 1000),
      isPro: true,
    });
    expect(mocks.userFindUnique).toHaveBeenCalledTimes(1);
    expect(mocks.userFindUnique).toHaveBeenCalledWith({
      where: { razorpaySubscriptionId: "sub_1" },
      select: ownerSelect,
    });
    expect(mocks.userUpdateMany).toHaveBeenCalledWith({
      where: { id: "user-1", razorpaySubscriptionId: "sub_1" },
      data: {
        razorpaySubscriptionId: "sub_1",
        subscriptionStatus: "ACTIVE",
        subscriptionPlan: "MONTHLY",
        currentPeriodEnd: new Date(futureEnd * 1000),
        isPro: true,
      },
    });
  });

  it.each(["cancelled", "completed"])("clears a scheduled cancellation once %s", async (status) => {
    mocks.userFindUnique.mockResolvedValueOnce(savedOwner);

    await syncSubscription(entity({ status }), now);

    expect(mocks.userUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ cancelAtPeriodEnd: false }) }),
    );
  });

  it.each(["active", "pending", "halted"])(
    "leaves a scheduled cancellation alone while %s",
    async (status) => {
      mocks.userFindUnique.mockResolvedValueOnce(savedOwner);

      await syncSubscription(entity({ status }), now);

      const [{ data }] = mocks.userUpdateMany.mock.calls[0];
      expect(data).not.toHaveProperty("cancelAtPeriodEnd");
    },
  );

  it.each([
    ["created", "CREATED", futureEnd, false],
    ["authenticated", "CREATED", futureEnd, false],
    ["active", "ACTIVE", futureEnd, true],
    ["pending", "PENDING", pastEnd, true],
    ["halted", "HALTED", futureEnd, true],
    ["halted", "HALTED", pastEnd, false],
    ["cancelled", "CANCELLED", futureEnd, true],
    ["cancelled", "CANCELLED", pastEnd, false],
    ["completed", "COMPLETED", futureEnd, true],
    ["completed", "COMPLETED", pastEnd, false],
    ["expired", "NONE", futureEnd, false],
  ] as const)("syncs %s as %s with a period paid until %s (isPro %s)", async (status, expected, currentEnd, isPro) => {
    mocks.userFindUnique.mockResolvedValueOnce({ ...savedOwner, currentPeriodEnd: toDate(currentEnd) });

    const result = await syncSubscription(entity({ status, current_end: currentEnd }), now);

    expect(result).toMatchObject({ status: expected, isPro });
    expect(mocks.userUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ subscriptionStatus: expected, isPro }),
      }),
    );
  });

  it.each(["pending", "halted", "cancelled"])(
    "keeps the paid period's end when a failed renewal is %s",
    async (status) => {
      mocks.userFindUnique.mockResolvedValueOnce({ ...savedOwner, currentPeriodEnd: toDate(pastEnd) });

      // Razorpay already reports the end of the new, unpaid period
      const result = await syncSubscription(entity({ status, current_end: futureEnd }), now);

      expect(result).toMatchObject({
        currentPeriodEnd: toDate(pastEnd),
        // Pro stays on only while Razorpay is still retrying the payment
        isPro: status === "pending",
      });
      expect(mocks.userUpdateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ currentPeriodEnd: toDate(pastEnd) }),
        }),
      );
    },
  );

  it("moves the period end forward once a renewal is paid", async () => {
    mocks.userFindUnique.mockResolvedValueOnce({ ...savedOwner, currentPeriodEnd: toDate(pastEnd) });

    await expect(syncSubscription(entity(), now)).resolves.toMatchObject({
      currentPeriodEnd: toDate(futureEnd),
      isPro: true,
    });
  });

  describe("when a halted subscription is active again", () => {
    const haltedOwner = {
      ...savedOwner,
      subscriptionStatus: "HALTED",
      currentPeriodEnd: toDate(pastEnd),
    };
    const paidInvoice = { status: "paid", billing_end: pastEnd };

    it("stays halted while the current period's invoice is unpaid", async () => {
      mocks.userFindUnique.mockResolvedValueOnce(haltedOwner);
      mocks.invoicesAll.mockResolvedValueOnce({
        items: [{ status: "issued", billing_end: futureEnd }, paidInvoice],
      });

      await expect(syncSubscription(entity(), now)).resolves.toMatchObject({
        status: "HALTED",
        currentPeriodEnd: toDate(pastEnd),
        isPro: false,
      });
      expect(mocks.invoicesAll).toHaveBeenCalledWith({ subscription_id: "sub_1" });
    });

    it("becomes active once the current period is paid", async () => {
      mocks.userFindUnique.mockResolvedValueOnce(haltedOwner);
      mocks.invoicesAll.mockResolvedValueOnce({
        items: [{ status: "paid", billing_end: futureEnd }, paidInvoice],
      });

      await expect(syncSubscription(entity(), now)).resolves.toMatchObject({
        status: "ACTIVE",
        currentPeriodEnd: toDate(futureEnd),
        isPro: true,
      });
    });

    it("saves nothing when the invoices can't be read, so the webhook is retried", async () => {
      const error = new Error("Razorpay is down");
      mocks.userFindUnique.mockResolvedValueOnce(haltedOwner);
      mocks.invoicesAll.mockRejectedValueOnce(error);

      await expect(syncSubscription(entity(), now)).rejects.toBe(error);
      expect(mocks.userUpdateMany).not.toHaveBeenCalled();
    });

    it.each(["ACTIVE", "PENDING", "CREATED"])(
      "doesn't look up invoices when the saved status is %s",
      async (subscriptionStatus) => {
        mocks.userFindUnique.mockResolvedValueOnce({ ...haltedOwner, subscriptionStatus });

        await expect(syncSubscription(entity(), now)).resolves.toMatchObject({ status: "ACTIVE" });
        expect(mocks.invoicesAll).not.toHaveBeenCalled();
      },
    );
  });

  it("doesn't trust the period end of a subscription never seen active", async () => {
    mocks.userFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...savedOwner, razorpaySubscriptionId: null });

    await expect(syncSubscription(entity({ status: "halted" }), now)).resolves.toMatchObject({
      currentPeriodEnd: null,
      isPro: false,
    });
  });

  it("falls back to notes.userId when the user has no subscription saved yet", async () => {
    mocks.userFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "user-1", razorpaySubscriptionId: null });

    await expect(syncSubscription(entity({ plan_id: "plan_yearly" }), now)).resolves.toMatchObject({
      userId: "user-1",
      plan: "YEARLY",
    });
    expect(mocks.userFindUnique).toHaveBeenLastCalledWith({
      where: { id: "user-1" },
      select: ownerSelect,
    });
    expect(mocks.userUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "user-1", razorpaySubscriptionId: null } }),
    );
  });

  it("ignores the notes user when they already have a different subscription", async () => {
    mocks.userFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "user-1", razorpaySubscriptionId: "sub_newer" });

    await expect(syncSubscription(entity(), now)).resolves.toBeNull();
    expect(mocks.userUpdateMany).not.toHaveBeenCalled();
  });

  it("returns null without writing for an unknown user", async () => {
    mocks.userFindUnique.mockResolvedValue(null);

    await expect(syncSubscription(entity(), now)).resolves.toBeNull();
    expect(mocks.userUpdateMany).not.toHaveBeenCalled();
  });

  it.each([
    ["no notes", undefined],
    ["empty notes array", []],
    ["a non-string userId", { userId: 42 }],
    ["an empty userId", { userId: "" }],
  ])("returns null when the subscription isn't saved and has %s", async (_label, notes) => {
    mocks.userFindUnique.mockResolvedValueOnce(null);

    await expect(syncSubscription(entity({ notes }), now)).resolves.toBeNull();
    expect(mocks.userFindUnique).toHaveBeenCalledTimes(1);
    expect(mocks.userUpdateMany).not.toHaveBeenCalled();
  });

  it("returns null when the user's subscription changed before the write", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(savedOwner);
    mocks.userUpdateMany.mockResolvedValue({ count: 0 });

    await expect(syncSubscription(entity(), now)).resolves.toBeNull();
  });

  it("saves a null period end when current_end is missing", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(savedOwner);

    await expect(
      syncSubscription(entity({ status: "created", current_end: null }), now),
    ).resolves.toMatchObject({ currentPeriodEnd: null, isPro: false });
    expect(mocks.userUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ currentPeriodEnd: null }) }),
    );
  });

  it("saves a null plan and logs it when the plan ID is unknown", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.userFindUnique.mockResolvedValueOnce(savedOwner);

    await expect(syncSubscription(entity({ plan_id: "plan_other" }), now)).resolves.toMatchObject({
      plan: null,
      isPro: true,
    });
    expect(error).toHaveBeenCalledWith(expect.stringContaining("plan_other"));
  });
});

describe("getBillingSummary", () => {
  const currentPeriodEnd = new Date("2027-01-14T12:00:00Z");

  function storedUser(overrides: Record<string, unknown> = {}) {
    return {
      subscriptionStatus: "ACTIVE",
      subscriptionPlan: "YEARLY",
      currentPeriodEnd,
      isPro: true,
      cancelAtPeriodEnd: false,
      ...overrides,
    };
  }

  it("returns the user's plan details", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(storedUser({ cancelAtPeriodEnd: true }));

    await expect(getBillingSummary("user-1")).resolves.toEqual({
      status: "ACTIVE",
      plan: "YEARLY",
      currentPeriodEnd,
      isPro: true,
      cancelAtPeriodEnd: true,
    });
    expect(mocks.userFindUnique).toHaveBeenCalledWith({
      where: { id: "user-1" },
      select: {
        subscriptionStatus: true,
        subscriptionPlan: true,
        currentPeriodEnd: true,
        isPro: true,
        cancelAtPeriodEnd: true,
      },
    });
  });

  it("returns null for an unknown user", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(null);

    await expect(getBillingSummary("missing")).resolves.toBeNull();
  });
});

describe("getSubscriptionState", () => {
  it("reads the user's saved subscription", async () => {
    const state = {
      razorpaySubscriptionId: "sub_1",
      subscriptionStatus: "CREATED",
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
    };
    mocks.userFindUnique.mockResolvedValueOnce(state);

    await expect(getSubscriptionState("user-1")).resolves.toEqual(state);
    expect(mocks.userFindUnique).toHaveBeenCalledWith({
      where: { id: "user-1" },
      select: {
        razorpaySubscriptionId: true,
        subscriptionStatus: true,
        currentPeriodEnd: true,
        cancelAtPeriodEnd: true,
      },
    });
  });
});

describe("markCancelAtPeriodEnd", () => {
  it("flags the cancellation only on the subscription that was cancelled", async () => {
    mocks.userUpdateMany.mockResolvedValueOnce({ count: 1 });

    await expect(markCancelAtPeriodEnd("user-1", "sub_1")).resolves.toBe(true);
    expect(mocks.userUpdateMany).toHaveBeenCalledWith({
      where: { id: "user-1", razorpaySubscriptionId: "sub_1" },
      data: { cancelAtPeriodEnd: true },
    });
  });

  it("returns false when the user's subscription changed meanwhile", async () => {
    mocks.userUpdateMany.mockResolvedValueOnce({ count: 0 });

    await expect(markCancelAtPeriodEnd("user-1", "sub_1")).resolves.toBe(false);
  });
});

describe("saveCreatedSubscription", () => {
  const previous = {
    razorpaySubscriptionId: "sub_old",
    subscriptionStatus: "CREATED" as const,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
  };

  it("saves the new subscription only over the state read before", async () => {
    mocks.userUpdateMany.mockResolvedValueOnce({ count: 1 });

    await expect(
      saveCreatedSubscription("user-1", previous, { id: "sub_new", plan: "MONTHLY" }),
    ).resolves.toBe(true);
    expect(mocks.userUpdateMany).toHaveBeenCalledWith({
      where: { id: "user-1", razorpaySubscriptionId: "sub_old", subscriptionStatus: "CREATED" },
      data: {
        razorpaySubscriptionId: "sub_new",
        subscriptionStatus: "CREATED",
        subscriptionPlan: "MONTHLY",
        currentPeriodEnd: null,
        isPro: false,
        cancelAtPeriodEnd: false,
      },
    });
  });

  it("matches a user with no subscription yet", async () => {
    mocks.userUpdateMany.mockResolvedValueOnce({ count: 1 });

    await saveCreatedSubscription(
      "user-1",
      {
        razorpaySubscriptionId: null,
        subscriptionStatus: "NONE",
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
      },
      { id: "sub_new", plan: "YEARLY" },
    );

    expect(mocks.userUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "user-1", razorpaySubscriptionId: null, subscriptionStatus: "NONE" },
      }),
    );
  });

  it("returns false when another request changed the subscription first", async () => {
    mocks.userUpdateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      saveCreatedSubscription("user-1", previous, { id: "sub_new", plan: "MONTHLY" }),
    ).resolves.toBe(false);
  });
});
