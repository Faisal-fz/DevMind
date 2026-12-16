import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ auth: vi.fn() }));

vi.mock("@/auth", () => ({ auth: mocks.auth }));

import { getUserId } from "./session";

describe("getUserId", () => {
  it("returns the signed-in user's id", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "user-1" } });
    await expect(getUserId()).resolves.toBe("user-1");
  });

  it.each([null, {}, { user: {} }])("returns null without a user id (%j)", async (session) => {
    mocks.auth.mockResolvedValue(session);
    await expect(getUserId()).resolves.toBeNull();
  });
});
