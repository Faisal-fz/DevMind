import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  checkRateLimit: vi.fn(),
  findUnique: vi.fn(),
  after: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  resetPasswordWithToken: vi.fn(),
  isInPasswordResetCooldown: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("bcryptjs", () => ({ default: { hash: async () => "hashed-password" } }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: mocks.findUnique } } }));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  checkRateLimit: mocks.checkRateLimit,
}));
vi.mock("@/lib/email/password-reset-email", () => ({
  sendPasswordResetEmail: mocks.sendPasswordResetEmail,
}));
vi.mock("@/lib/email/password-reset-token", () => ({
  isInPasswordResetCooldown: mocks.isInPasswordResetCooldown,
  resetPasswordWithToken: mocks.resetPasswordWithToken,
}));

import { requestPasswordReset, resetPassword } from "./password-reset";

function formData(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const validReset = { token: "abc", password: "newpassword1", confirmPassword: "newpassword1" };

beforeEach(() => {
  mocks.checkRateLimit.mockResolvedValue({ success: true, remaining: 1, reset: 0 });
});

describe("requestPasswordReset", () => {
  it("rejects an invalid email without touching the database", async () => {
    const result = await requestPasswordReset({ success: false }, formData({ email: "nope" }));

    expect(result).toEqual({ success: false, error: "Enter a valid email address.", email: "nope" });
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("returns the same message whether or not the account exists", async () => {
    mocks.findUnique.mockResolvedValueOnce(null);
    const missing = await requestPasswordReset({ success: false }, formData({ email: "a@example.com" }));

    mocks.findUnique.mockResolvedValueOnce({ email: "b@example.com", name: "B", password: "hash" });
    const existing = await requestPasswordReset({ success: false }, formData({ email: "b@example.com" }));

    expect(missing).toEqual(existing);
    expect(mocks.after).toHaveBeenCalledTimes(1);
  });

  it("doesn't send a reset email to GitHub-only accounts", async () => {
    mocks.findUnique.mockResolvedValueOnce({ email: "gh@example.com", name: "GH", password: null });

    const result = await requestPasswordReset({ success: false }, formData({ email: "gh@example.com" }));

    expect(result.success).toBe(true);
    expect(mocks.after).not.toHaveBeenCalled();
  });

  it("returns a rate limited result", async () => {
    mocks.checkRateLimit.mockResolvedValueOnce({ success: false, remaining: 0, reset: 0 });

    const result = await requestPasswordReset({ success: false }, formData({ email: "a@example.com" }));

    expect(result.rateLimited).toBe(true);
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("returns a generic error when the database lookup fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.findUnique.mockRejectedValueOnce(new Error("db down"));

    const result = await requestPasswordReset({ success: false }, formData({ email: "a@example.com" }));

    expect(result).toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
      email: "a@example.com",
    });
  });

  describe("email sent after the response", () => {
    async function runAfterCallback(): Promise<void> {
      mocks.findUnique.mockResolvedValueOnce({ email: "b@example.com", name: "B", password: "hash" });
      await requestPasswordReset({ success: false }, formData({ email: "b@example.com" }));
      const callback = mocks.after.mock.calls[0]?.[0] as () => Promise<void>;
      await callback();
    }

    it("sends the reset email when not in cooldown", async () => {
      mocks.isInPasswordResetCooldown.mockResolvedValueOnce(false);

      await runAfterCallback();

      expect(mocks.sendPasswordResetEmail).toHaveBeenCalledWith("b@example.com", "B");
    });

    it("skips the email during the cooldown", async () => {
      mocks.isInPasswordResetCooldown.mockResolvedValueOnce(true);

      await runAfterCallback();

      expect(mocks.sendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it("logs email failures instead of throwing", async () => {
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
      mocks.isInPasswordResetCooldown.mockResolvedValueOnce(false);
      mocks.sendPasswordResetEmail.mockRejectedValueOnce(new Error("resend down"));

      await expect(runAfterCallback()).resolves.toBeUndefined();
      expect(consoleError).toHaveBeenCalled();
    });
  });
});

describe("resetPassword", () => {
  it("returns field errors for mismatched passwords", async () => {
    const result = await resetPassword(
      { success: false },
      formData({ ...validReset, confirmPassword: "different1" }),
    );

    expect(result).toEqual({ success: false, fieldErrors: { confirmPassword: "Passwords do not match" } });
  });

  it("flags a missing token as invalid", async () => {
    const result = await resetPassword({ success: false }, formData({ ...validReset, token: "" }));

    expect(result.tokenInvalid).toBe(true);
  });

  it("returns a rate limited result before hashing", async () => {
    mocks.checkRateLimit.mockResolvedValueOnce({ success: false, remaining: 0, reset: 0 });

    const result = await resetPassword({ success: false }, formData(validReset));

    expect(result.rateLimited).toBe(true);
    expect(mocks.resetPasswordWithToken).not.toHaveBeenCalled();
  });

  it("returns a generic error when saving the password fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.resetPasswordWithToken.mockRejectedValueOnce(new Error("db down"));

    const result = await resetPassword({ success: false }, formData(validReset));

    expect(result).toEqual({ success: false, error: "Something went wrong. Please try again." });
  });

  it.each([
    ["expired", "This reset link has expired."],
    ["invalid", "This reset link is invalid or has already been used."],
  ] as const)("reports a %s token", async (status, error) => {
    mocks.resetPasswordWithToken.mockResolvedValueOnce(status);

    const result = await resetPassword({ success: false }, formData(validReset));

    expect(result).toEqual({ success: false, tokenInvalid: true, error });
  });

  it("saves the hashed password and redirects to sign-in", async () => {
    mocks.resetPasswordWithToken.mockResolvedValueOnce("valid");

    await expect(resetPassword({ success: false }, formData(validReset))).rejects.toThrow(
      "NEXT_REDIRECT:/sign-in?reset=1",
    );
    expect(mocks.resetPasswordWithToken).toHaveBeenCalledWith("abc", "hashed-password");
  });
});
