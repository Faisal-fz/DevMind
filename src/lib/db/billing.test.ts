import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  userUpdateMany: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: mocks.userFindUnique, updateMany: mocks.userUpdateMany } },
}));

import type { RazorpaySubscriptionEntity } from "@/types/billing";
import {
  getBillingSummary,
  getSubscriptionState,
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

const savedOwner = { id: "user-1", razorpaySubscriptionId: "sub_1" };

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
      select: { id: true, razorpaySubscriptionId: true },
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
  ] as const)("syncs %s as %s (isPro %s)", async (status, expected, currentEnd, isPro) => {
    mocks.userFindUnique.mockResolvedValueOnce(savedOwner);

    const result = await syncSubscription(entity({ status, current_end: currentEnd }), now);

    expect(result).toMatchObject({ status: expected, isPro });
    expect(mocks.userUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ subscriptionStatus: expected, isPro }),
      }),
    );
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
      select: { id: true, razorpaySubscriptionId: true },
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
  it("returns the user's plan details", async () => {
    const currentPeriodEnd = new Date("2027-01-14T12:00:00Z");
    mocks.userFindUnique.mockResolvedValueOnce({
      subscriptionStatus: "ACTIVE",
      subscriptionPlan: "YEARLY",
      currentPeriodEnd,
      isPro: true,
    });

    await expect(getBillingSummary("user-1")).resolves.toEqual({
      status: "ACTIVE",
      plan: "YEARLY",
      currentPeriodEnd,
      isPro: true,
    });
    expect(mocks.userFindUnique).toHaveBeenCalledWith({
      where: { id: "user-1" },
      select: { subscriptionStatus: true, subscriptionPlan: true, currentPeriodEnd: true, isPro: true },
    });
  });

  it("returns null for an unknown user", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(null);

    await expect(getBillingSummary("missing")).resolves.toBeNull();
  });
});

describe("getSubscriptionState", () => {
  it("reads the user's saved subscription", async () => {
    const state = { razorpaySubscriptionId: "sub_1", subscriptionStatus: "CREATED", currentPeriodEnd: null };
    mocks.userFindUnique.mockResolvedValueOnce(state);

    await expect(getSubscriptionState("user-1")).resolves.toEqual(state);
    expect(mocks.userFindUnique).toHaveBeenCalledWith({
      where: { id: "user-1" },
      select: { razorpaySubscriptionId: true, subscriptionStatus: true, currentPeriodEnd: true },
    });
  });
});

describe("saveCreatedSubscription", () => {
  const previous = {
    razorpaySubscriptionId: "sub_old",
    subscriptionStatus: "CREATED" as const,
    currentPeriodEnd: null,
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
      },
    });
  });

  it("matches a user with no subscription yet", async () => {
    mocks.userUpdateMany.mockResolvedValueOnce({ count: 1 });

    await saveCreatedSubscription(
      "user-1",
      { razorpaySubscriptionId: null, subscriptionStatus: "NONE", currentPeriodEnd: null },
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
