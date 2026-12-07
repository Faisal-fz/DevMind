import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  signOut: vi.fn(),
  checkRateLimit: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
  compare: vi.fn(),
  hash: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth, signOut: mocks.signOut }));
vi.mock("bcryptjs", () => ({ default: { compare: mocks.compare, hash: mocks.hash } }));
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: mocks.findUnique, update: mocks.update } },
}));
vi.mock("@/lib/db/items", () => ({ getUserFileKeys: vi.fn() }));
vi.mock("@/lib/r2", () => ({ deleteFilesQuietly: vi.fn() }));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  checkRateLimit: mocks.checkRateLimit,
}));

import { changePassword } from "./profile";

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
