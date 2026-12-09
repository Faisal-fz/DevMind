import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  createCollectionQuery: vi.fn(),
  getCollectionOptionsQuery: vi.fn(),
  updateCollectionQuery: vi.fn(),
  deleteCollectionQuery: vi.fn(),
  toggleCollectionFavoriteQuery: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db/collections", () => ({
  createCollection: mocks.createCollectionQuery,
  getCollectionOptions: mocks.getCollectionOptionsQuery,
  updateCollection: mocks.updateCollectionQuery,
  deleteCollection: mocks.deleteCollectionQuery,
  toggleCollectionFavorite: mocks.toggleCollectionFavoriteQuery,
}));

import {
  createCollection,
  deleteCollection,
  getCollectionOptions,
  toggleCollectionFavorite,
  updateCollection,
} from "./collections";

const collection = { id: "col-1", name: "React", description: "Hooks", isFavorite: false };

beforeEach(() => {
  mocks.auth.mockResolvedValue({ user: { id: "user-1" } });
});

describe("getCollectionOptions", () => {
  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(getCollectionOptions()).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.getCollectionOptionsQuery).not.toHaveBeenCalled();
  });

  it("returns the session user's collections", async () => {
    const options = [{ id: "col-1", name: "React" }];
    mocks.getCollectionOptionsQuery.mockResolvedValue(options);

    await expect(getCollectionOptions()).resolves.toEqual({ success: true, data: options });
    expect(mocks.getCollectionOptionsQuery).toHaveBeenCalledWith("user-1");
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getCollectionOptionsQuery.mockRejectedValue(new Error("db down"));

    await expect(getCollectionOptions()).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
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

describe("updateCollection", () => {
  it("returns field errors for invalid input without touching the database", async () => {
    const result = await updateCollection("col-1", { name: "" });

    expect(result).toEqual({
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: { name: "Name is required" },
    });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.updateCollectionQuery).not.toHaveBeenCalled();
  });

  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(updateCollection("col-1", { name: "React" })).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.updateCollectionQuery).not.toHaveBeenCalled();
  });

  it("rejects an id that isn't a non-empty string", async () => {
    const result = await updateCollection(42 as unknown as string, { name: "React" });

    expect(result).toEqual({ success: false, error: "Collection not found." });
    expect(mocks.updateCollectionQuery).not.toHaveBeenCalled();
  });

  it("updates the session user's collection with trimmed values", async () => {
    mocks.updateCollectionQuery.mockResolvedValue(collection);

    const result = await updateCollection("col-1", { name: " React ", description: "  " });

    expect(result).toEqual({ success: true, data: collection });
    expect(mocks.updateCollectionQuery).toHaveBeenCalledWith("user-1", "col-1", {
      name: "React",
      description: null,
    });
  });

  it("returns not found when the collection is missing or another user's", async () => {
    mocks.updateCollectionQuery.mockResolvedValue(null);

    await expect(updateCollection("col-9", { name: "React" })).resolves.toEqual({
      success: false,
      error: "Collection not found.",
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.updateCollectionQuery.mockRejectedValue(new Error("db down"));

    await expect(updateCollection("col-1", { name: "React" })).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});

describe("deleteCollection", () => {
  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(deleteCollection("col-1")).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.deleteCollectionQuery).not.toHaveBeenCalled();
  });

  it("rejects an empty id", async () => {
    await expect(deleteCollection("")).resolves.toEqual({
      success: false,
      error: "Collection not found.",
    });
    expect(mocks.deleteCollectionQuery).not.toHaveBeenCalled();
  });

  it("deletes the session user's collection", async () => {
    mocks.deleteCollectionQuery.mockResolvedValue(true);

    await expect(deleteCollection("col-1")).resolves.toEqual({
      success: true,
      data: { id: "col-1" },
    });
    expect(mocks.deleteCollectionQuery).toHaveBeenCalledWith("user-1", "col-1");
  });

  it("returns not found when nothing was deleted", async () => {
    mocks.deleteCollectionQuery.mockResolvedValue(false);

    await expect(deleteCollection("col-9")).resolves.toEqual({
      success: false,
      error: "Collection not found.",
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.deleteCollectionQuery.mockRejectedValue(new Error("db down"));

    await expect(deleteCollection("col-1")).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});

describe("toggleCollectionFavorite", () => {
  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(toggleCollectionFavorite("col-1")).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.toggleCollectionFavoriteQuery).not.toHaveBeenCalled();
  });

  it("rejects a missing or non-string id", async () => {
    for (const collectionId of ["", 42, null]) {
      const result = await toggleCollectionFavorite(collectionId as unknown as string);
      expect(result).toEqual({ success: false, error: "Collection not found." });
    }
    expect(mocks.toggleCollectionFavoriteQuery).not.toHaveBeenCalled();
  });

  it("toggles the session user's collection and returns the stored value", async () => {
    mocks.toggleCollectionFavoriteQuery.mockResolvedValue({ isFavorite: true });

    await expect(toggleCollectionFavorite("col-1")).resolves.toEqual({
      success: true,
      data: { isFavorite: true },
    });
    expect(mocks.toggleCollectionFavoriteQuery).toHaveBeenCalledWith("user-1", "col-1");
  });

  it("returns not found when the collection doesn't exist or isn't the user's", async () => {
    mocks.toggleCollectionFavoriteQuery.mockResolvedValue(null);

    await expect(toggleCollectionFavorite("col-9")).resolves.toEqual({
      success: false,
      error: "Collection not found.",
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.toggleCollectionFavoriteQuery.mockRejectedValue(new Error("db down"));

    await expect(toggleCollectionFavorite("col-1")).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});
