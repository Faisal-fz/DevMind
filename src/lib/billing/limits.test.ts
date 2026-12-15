import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  itemCount: vi.fn(),
  collectionCount: vi.fn(),
  getSubscriptionState: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    item: { count: mocks.itemCount },
    collection: { count: mocks.collectionCount },
  },
}));
vi.mock("@/lib/db/billing", () => ({ getSubscriptionState: mocks.getSubscriptionState }));

import {
  canCreateCollection,
  canCreateItem,
  canUploadFiles,
  canUseAi,
  canViewItemType,
  userCanUpgrade,
  userHasProAccess,
} from "./limits";

const freeState = {
  razorpaySubscriptionId: null,
  subscriptionStatus: "NONE",
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
};

const proState = {
  razorpaySubscriptionId: "sub_1",
  subscriptionStatus: "ACTIVE",
  currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  cancelAtPeriodEnd: false,
};

beforeEach(() => {
  vi.stubEnv("PRO_GATING_ENABLED", "true");
  mocks.getSubscriptionState.mockResolvedValue(freeState);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("userHasProAccess", () => {
  it("reads the user's subscription state", async () => {
    mocks.getSubscriptionState.mockResolvedValue(proState);

    await expect(userHasProAccess("user-1")).resolves.toBe(true);
    expect(mocks.getSubscriptionState).toHaveBeenCalledWith("user-1");
  });

  it("is false for a free user and a missing user", async () => {
    await expect(userHasProAccess("user-1")).resolves.toBe(false);

    mocks.getSubscriptionState.mockResolvedValue(null);
    await expect(userHasProAccess("user-1")).resolves.toBe(false);
  });
});

describe("userCanUpgrade", () => {
  beforeEach(() => {
    vi.stubEnv("BILLING_ENABLED", "true");
  });

  it("is true for a free user, also while gating is off", async () => {
    await expect(userCanUpgrade("user-1")).resolves.toBe(true);
    expect(mocks.getSubscriptionState).toHaveBeenCalledWith("user-1");

    vi.stubEnv("PRO_GATING_ENABLED", "false");
    await expect(userCanUpgrade("user-1")).resolves.toBe(true);
  });

  it("is true again once a cancelled subscription's period has ended", async () => {
    mocks.getSubscriptionState.mockResolvedValue({
      ...proState,
      subscriptionStatus: "CANCELLED",
      currentPeriodEnd: new Date(Date.now() - 1000),
    });

    await expect(userCanUpgrade("user-1")).resolves.toBe(true);
  });

  it("is false for Pro users and missing users", async () => {
    mocks.getSubscriptionState.mockResolvedValue(proState);
    await expect(userCanUpgrade("user-1")).resolves.toBe(false);

    mocks.getSubscriptionState.mockResolvedValue(null);
    await expect(userCanUpgrade("user-1")).resolves.toBe(false);
  });

  it("is false for a halted subscription even after its period ended", async () => {
    mocks.getSubscriptionState.mockResolvedValue({
      ...proState,
      subscriptionStatus: "HALTED",
      currentPeriodEnd: null,
    });

    await expect(userCanUpgrade("user-1")).resolves.toBe(false);
  });

  it("is false without reading the subscription while billing is off", async () => {
    vi.stubEnv("BILLING_ENABLED", "false");

    await expect(userCanUpgrade("user-1")).resolves.toBe(false);
    expect(mocks.getSubscriptionState).not.toHaveBeenCalled();
  });
});

describe("canCreateItem", () => {
  it("allows a free user under the limit and counts only their items", async () => {
    mocks.itemCount.mockResolvedValue(49);

    await expect(canCreateItem("user-1")).resolves.toEqual({ allowed: true, used: 49, limit: 50 });
    expect(mocks.itemCount).toHaveBeenCalledWith({ where: { userId: "user-1" } });
  });

  it("blocks a free user at the limit", async () => {
    mocks.itemCount.mockResolvedValue(50);

    await expect(canCreateItem("user-1")).resolves.toEqual({ allowed: false, used: 50, limit: 50 });
  });

  it("blocks a free user over the limit (e.g. after a downgrade)", async () => {
    mocks.itemCount.mockResolvedValue(80);

    await expect(canCreateItem("user-1")).resolves.toEqual({ allowed: false, used: 80, limit: 50 });
  });

  it("lets Pro users through without counting", async () => {
    mocks.getSubscriptionState.mockResolvedValue(proState);

    await expect(canCreateItem("user-1")).resolves.toEqual({ allowed: true });
    expect(mocks.itemCount).not.toHaveBeenCalled();
  });

  it("lets everyone through when gating is off, without touching the database", async () => {
    vi.stubEnv("PRO_GATING_ENABLED", "false");

    await expect(canCreateItem("user-1")).resolves.toEqual({ allowed: true });
    expect(mocks.getSubscriptionState).not.toHaveBeenCalled();
    expect(mocks.itemCount).not.toHaveBeenCalled();
  });
});

describe("canCreateCollection", () => {
  it("allows a free user under the limit and counts only their collections", async () => {
    mocks.collectionCount.mockResolvedValue(2);

    await expect(canCreateCollection("user-1")).resolves.toEqual({
      allowed: true,
      used: 2,
      limit: 3,
    });
    expect(mocks.collectionCount).toHaveBeenCalledWith({ where: { userId: "user-1" } });
  });

  it("blocks a free user at and over the limit", async () => {
    mocks.collectionCount.mockResolvedValue(3);
    await expect(canCreateCollection("user-1")).resolves.toMatchObject({ allowed: false });

    mocks.collectionCount.mockResolvedValue(5);
    await expect(canCreateCollection("user-1")).resolves.toMatchObject({ allowed: false });
  });

  it("lets Pro users through", async () => {
    mocks.getSubscriptionState.mockResolvedValue(proState);

    await expect(canCreateCollection("user-1")).resolves.toEqual({ allowed: true });
    expect(mocks.collectionCount).not.toHaveBeenCalled();
  });

  it("lets everyone through when gating is off", async () => {
    vi.stubEnv("PRO_GATING_ENABLED", undefined);

    await expect(canCreateCollection("user-1")).resolves.toEqual({ allowed: true });
    expect(mocks.collectionCount).not.toHaveBeenCalled();
  });
});

// The rule POST /api/upload applies
describe("canUploadFiles", () => {
  it("blocks free users", async () => {
    await expect(canUploadFiles("user-1")).resolves.toEqual({ allowed: false });
  });

  it("blocks a user whose cancelled subscription has ended", async () => {
    mocks.getSubscriptionState.mockResolvedValue({
      ...proState,
      subscriptionStatus: "CANCELLED",
      currentPeriodEnd: new Date(Date.now() - 1000),
    });

    await expect(canUploadFiles("user-1")).resolves.toEqual({ allowed: false });
  });

  it("allows Pro users", async () => {
    mocks.getSubscriptionState.mockResolvedValue(proState);

    await expect(canUploadFiles("user-1")).resolves.toEqual({ allowed: true });
  });

  it("allows everyone when gating is off", async () => {
    vi.stubEnv("PRO_GATING_ENABLED", "false");

    await expect(canUploadFiles("user-1")).resolves.toEqual({ allowed: true });
    expect(mocks.getSubscriptionState).not.toHaveBeenCalled();
  });
});

describe("canUseAi", () => {
  it("blocks free users and allows Pro users", async () => {
    await expect(canUseAi("user-1")).resolves.toEqual({ allowed: false });

    mocks.getSubscriptionState.mockResolvedValue(proState);
    await expect(canUseAi("user-1")).resolves.toEqual({ allowed: true });
  });

  it("allows everyone when gating is off", async () => {
    vi.stubEnv("PRO_GATING_ENABLED", "false");

    await expect(canUseAi("user-1")).resolves.toEqual({ allowed: true });
  });
});

describe("canViewItemType", () => {
  it.each(["file", "image"])("blocks free users from the %s page", async (typeName) => {
    await expect(canViewItemType("user-1", typeName)).resolves.toEqual({ allowed: false });
  });

  it.each(["file", "image"])("allows Pro users on the %s page", async (typeName) => {
    mocks.getSubscriptionState.mockResolvedValue(proState);

    await expect(canViewItemType("user-1", typeName)).resolves.toEqual({ allowed: true });
  });

  it("allows free users on other types without reading their subscription", async () => {
    await expect(canViewItemType("user-1", "snippet")).resolves.toEqual({ allowed: true });
    expect(mocks.getSubscriptionState).not.toHaveBeenCalled();
  });

  it("allows everyone when gating is off", async () => {
    vi.stubEnv("PRO_GATING_ENABLED", "false");

    await expect(canViewItemType("user-1", "file")).resolves.toEqual({ allowed: true });
    expect(mocks.getSubscriptionState).not.toHaveBeenCalled();
  });
});
