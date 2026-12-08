import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  createCollectionQuery: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db/collections", () => ({ createCollection: mocks.createCollectionQuery }));

import { createCollection } from "./collections";

const collection = { id: "col-1", name: "React", description: "Hooks", isFavorite: false };

beforeEach(() => {
  mocks.auth.mockResolvedValue({ user: { id: "user-1" } });
});

describe("createCollection", () => {
  it("returns field errors for invalid input without touching the database", async () => {
    const result = await createCollection({ name: " ", description: "a".repeat(2001) });

    expect(result).toEqual({
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: {
        name: "Name is required",
        description: "Description must be 2,000 characters or fewer",
      },
    });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.createCollectionQuery).not.toHaveBeenCalled();
  });

  it("rejects a payload that isn't an object", async () => {
    const result = await createCollection(null);

    expect(result.success).toBe(false);
    expect(mocks.createCollectionQuery).not.toHaveBeenCalled();
  });

  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(createCollection({ name: "React" })).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.createCollectionQuery).not.toHaveBeenCalled();
  });

  it("creates the collection for the session user with trimmed values", async () => {
    mocks.createCollectionQuery.mockResolvedValue(collection);

    const result = await createCollection({ name: "  React ", description: " Hooks " });

    expect(result).toEqual({ success: true, data: collection });
    expect(mocks.createCollectionQuery).toHaveBeenCalledWith("user-1", {
      name: "React",
      description: "Hooks",
    });
  });

  it("saves a blank description as null", async () => {
    mocks.createCollectionQuery.mockResolvedValue({ ...collection, description: null });

    await createCollection({ name: "React", description: "  " });

    expect(mocks.createCollectionQuery).toHaveBeenCalledWith("user-1", {
      name: "React",
      description: null,
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.createCollectionQuery.mockRejectedValue(new Error("db down"));

    await expect(createCollection({ name: "React" })).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});
