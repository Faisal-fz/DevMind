import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  signOut: vi.fn(),
  checkRateLimit: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
  compare: vi.fn(),
  hash: vi.fn(),
  userDelete: vi.fn(),
  tokenDeleteMany: vi.fn(),
  transaction: vi.fn(),
  getUserFileKeys: vi.fn(),
  deleteFilesQuietly: vi.fn(),
  subscriptionCancel: vi.fn(),
  subscriptionFetch: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth, signOut: mocks.signOut }));
vi.mock("bcryptjs", () => ({ default: { compare: mocks.compare, hash: mocks.hash } }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: mocks.findUnique, update: mocks.update, delete: mocks.userDelete },
    verificationToken: { deleteMany: mocks.tokenDeleteMany },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/db/items", () => ({ getUserFileKeys: mocks.getUserFileKeys }));
vi.mock("@/lib/r2", () => ({ deleteFilesQuietly: mocks.deleteFilesQuietly }));
// Razorpay is never called for real
vi.mock("@/lib/razorpay", () => ({
  getRazorpay: () => ({
    subscriptions: { cancel: mocks.subscriptionCancel, fetch: mocks.subscriptionFetch },
  }),
}));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  checkRateLimit: mocks.checkRateLimit,
}));

import { changePassword, deleteAccount } from "./profile";

const INITIAL = { success: false };

function formData(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const valid = formData({
  currentPassword: "oldpassword1",
  password: "newpassword1",
  confirmPassword: "newpassword1",
});

beforeEach(() => {
  mocks.auth.mockResolvedValue({ user: { id: "user-1" } });
  mocks.checkRateLimit.mockResolvedValue({ success: true, remaining: 4, reset: 0 });
  mocks.findUnique.mockResolvedValue({ password: "stored-hash" });
  mocks.compare.mockResolvedValue(true);
  mocks.hash.mockResolvedValue("new-hash");
});

describe("changePassword", () => {
  it("returns the signed-out error without a session", async () => {
    mocks.auth.mockResolvedValue(null);

    const result = await changePassword(INITIAL, valid);

    expect(result).toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
  });

  it("returns field errors for invalid input without using up an attempt", async () => {
    const result = await changePassword(
      INITIAL,
      formData({ currentPassword: "", password: "short", confirmPassword: "short" }),
    );

    expect(result.success).toBe(false);
    expect(result.fieldErrors?.currentPassword).toBe("Current password is required");
    expect(result.fieldErrors?.password).toBeDefined();
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
  });

  it("is rate limited per user before checking the current password", async () => {
    mocks.checkRateLimit.mockResolvedValue({ success: false, remaining: 0, reset: Date.now() + 60_000 });

    const result = await changePassword(INITIAL, valid);

    expect(mocks.checkRateLimit).toHaveBeenCalledWith("changePassword", "user-1");
    expect(result).toMatchObject({ success: false, rateLimited: true });
    expect(result.error).toMatch(/Too many attempts/);
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.compare).not.toHaveBeenCalled();
  });

  it("rejects a wrong current password", async () => {
    mocks.compare.mockResolvedValue(false);

    const result = await changePassword(INITIAL, valid);

    expect(result).toEqual({
      success: false,
      fieldErrors: { currentPassword: "Current password is incorrect" },
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("refuses accounts without a password", async () => {
    mocks.findUnique.mockResolvedValue({ password: null });

    const result = await changePassword(INITIAL, valid);

    expect(result.error).toBe("This account signs in with GitHub and has no password.");
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("saves the new hash on success", async () => {
    const result = await changePassword(INITIAL, valid);

    expect(result).toEqual({ success: true, data: { message: "Password updated." } });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { password: "new-hash" },
    });
  });

  it("returns the generic error when the database fails", async () => {
    mocks.findUnique.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await changePassword(INITIAL, valid);

    expect(result).toEqual({ success: false, error: "Something went wrong. Please try again." });
  });
});

describe("deleteAccount", () => {
  const CANCEL_FAILED_ERROR =
    "We couldn't cancel your subscription, so your account wasn't deleted. Please try again.";

  function storedUser(overrides: Record<string, unknown> = {}) {
    return {
      email: "user@example.com",
      razorpaySubscriptionId: null,
      subscriptionStatus: "NONE",
      ...overrides,
    };
  }

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.findUnique.mockResolvedValue(storedUser());
    mocks.getUserFileKeys.mockResolvedValue(["users/user-1/a.png"]);
    mocks.transaction.mockResolvedValue([]);
    mocks.subscriptionCancel.mockResolvedValue({ id: "sub_1", status: "cancelled" });
  });

  it("rejects a wrong confirmation before checking the session", async () => {
    await expect(deleteAccount("delete")).resolves.toEqual({
      success: false,
      error: "Type DELETE to confirm.",
    });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("returns the signed-out error without a session", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(deleteAccount("DELETE")).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("deletes a user without a subscription without calling Razorpay", async () => {
    await expect(deleteAccount("DELETE")).resolves.toEqual({ success: true });

    expect(mocks.subscriptionCancel).not.toHaveBeenCalled();
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.deleteFilesQuietly).toHaveBeenCalledWith(["users/user-1/a.png"]);
    expect(mocks.signOut).toHaveBeenCalledWith({ redirectTo: "/sign-in?deleted=1" });
  });

  it.each(["CREATED", "ACTIVE", "PENDING", "HALTED"])(
    "cancels a %s subscription immediately before deleting",
    async (subscriptionStatus) => {
      mocks.findUnique.mockResolvedValue(
        storedUser({ razorpaySubscriptionId: "sub_1", subscriptionStatus }),
      );

      await expect(deleteAccount("DELETE")).resolves.toEqual({ success: true });

      expect(mocks.subscriptionCancel).toHaveBeenCalledWith("sub_1", false);
      expect(mocks.subscriptionCancel.mock.invocationCallOrder[0]).toBeLessThan(
        mocks.transaction.mock.invocationCallOrder[0],
      );
    },
  );

  it.each(["CANCELLED", "COMPLETED"])(
    "doesn't call Razorpay for a %s subscription",
    async (subscriptionStatus) => {
      mocks.findUnique.mockResolvedValue(
        storedUser({ razorpaySubscriptionId: "sub_1", subscriptionStatus }),
      );

      await expect(deleteAccount("DELETE")).resolves.toEqual({ success: true });
      expect(mocks.subscriptionCancel).not.toHaveBeenCalled();
    },
  );

  it("still deletes when Razorpay reports the subscription has already ended", async () => {
    mocks.findUnique.mockResolvedValue(
      storedUser({ razorpaySubscriptionId: "sub_1", subscriptionStatus: "ACTIVE" }),
    );
    mocks.subscriptionCancel.mockRejectedValue(new Error("already cancelled"));
    mocks.subscriptionFetch.mockResolvedValue({ id: "sub_1", status: "cancelled" });

    await expect(deleteAccount("DELETE")).resolves.toEqual({ success: true });
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
  });

  it("stops without deleting when Razorpay can't cancel the subscription", async () => {
    mocks.findUnique.mockResolvedValue(
      storedUser({ razorpaySubscriptionId: "sub_1", subscriptionStatus: "ACTIVE" }),
    );
    mocks.subscriptionCancel.mockRejectedValue(new Error("Razorpay down"));
    mocks.subscriptionFetch.mockResolvedValue({ id: "sub_1", status: "active" });

    await expect(deleteAccount("DELETE")).resolves.toEqual({
      success: false,
      error: CANCEL_FAILED_ERROR,
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.deleteFilesQuietly).not.toHaveBeenCalled();
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it("stops without deleting when Razorpay can't be reached at all", async () => {
    mocks.findUnique.mockResolvedValue(
      storedUser({ razorpaySubscriptionId: "sub_1", subscriptionStatus: "HALTED" }),
    );
    mocks.subscriptionCancel.mockRejectedValue(new Error("network"));
    mocks.subscriptionFetch.mockRejectedValue(new Error("network"));

    await expect(deleteAccount("DELETE")).resolves.toEqual({
      success: false,
      error: CANCEL_FAILED_ERROR,
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("just signs out when the user is already gone", async () => {
    mocks.findUnique.mockResolvedValue(null);

    await expect(deleteAccount("DELETE")).resolves.toEqual({ success: true });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.signOut).toHaveBeenCalled();
  });

  it("returns the generic error and keeps the files when the delete fails", async () => {
    mocks.transaction.mockRejectedValue(new Error("db down"));

    await expect(deleteAccount("DELETE")).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
    expect(mocks.deleteFilesQuietly).not.toHaveBeenCalled();
    expect(mocks.signOut).not.toHaveBeenCalled();
  });
});
