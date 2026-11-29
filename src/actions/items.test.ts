import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  createItemQuery: vi.fn(),
  updateItemQuery: vi.fn(),
  deleteItemQuery: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db/items", () => ({
  createItem: mocks.createItemQuery,
  updateItem: mocks.updateItemQuery,
  deleteItem: mocks.deleteItemQuery,
}));

import { createItem, deleteItem, updateItem } from "./items";

const input = {
  title: "  useAuth Hook ",
  description: "",
  content: "export function useAuth() {}",
  language: "typescript",
  tags: ["auth", "react"],
};

const updated = {
  id: "item-1",
  title: "useAuth Hook",
  contentType: "TEXT",
  content: "export function useAuth() {}",
  fileUrl: null,
  fileName: null,
  fileSize: null,
  url: null,
  description: null,
  isFavorite: false,
  isPinned: false,
  language: "typescript",
  createdAt: new Date("2026-01-15T10:00:00Z"),
  updatedAt: new Date("2026-02-01T10:00:00Z"),
  typeName: "snippet",
  tags: ["auth", "react"],
  collections: [],
};

beforeEach(() => {
  mocks.auth.mockResolvedValue({ user: { id: "user-1" } });
});

describe("createItem", () => {
  const createInput = { ...input, type: "snippet" };

  it("returns field errors for invalid input without touching the database", async () => {
    const result = await createItem({ ...createInput, type: "link", title: " ", url: "" });

    expect(result).toEqual({
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: { title: "Title is required", url: "URL is required" },
    });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("returns a type field error for a type that can't be created", async () => {
    const result = await createItem({ ...createInput, type: "image" });

    expect(result.fieldErrors).toEqual({ type: "Choose an item type" });
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("rejects a payload that isn't an object", async () => {
    const result = await createItem(null);

    expect(result.success).toBe(false);
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(createItem(createInput)).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("passes the session user and parsed data to the query", async () => {
    mocks.createItemQuery.mockResolvedValue(updated);

    await createItem(createInput);

    expect(mocks.createItemQuery).toHaveBeenCalledWith("user-1", {
      type: "snippet",
      title: "useAuth Hook",
      description: null,
      content: "export function useAuth() {}",
      url: undefined,
      language: "typescript",
      tags: ["auth", "react"],
    });
  });

  it("returns the created item with ISO date strings", async () => {
    mocks.createItemQuery.mockResolvedValue(updated);

    await expect(createItem(createInput)).resolves.toEqual({
      success: true,
      data: {
        ...updated,
        createdAt: "2026-01-15T10:00:00.000Z",
        updatedAt: "2026-02-01T10:00:00.000Z",
      },
    });
  });

  it("returns a generic error when the item type is missing", async () => {
    mocks.createItemQuery.mockResolvedValue(null);

    await expect(createItem(createInput)).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.createItemQuery.mockRejectedValue(new Error("db down"));

    await expect(createItem(createInput)).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});

describe("updateItem", () => {
  it("returns field errors for invalid input without touching the database", async () => {
    const result = await updateItem("item-1", { ...input, title: " ", url: "javascript:alert(1)" });

    expect(result).toEqual({
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: { title: "Title is required", url: "Enter a valid http(s) URL" },
    });
    expect(mocks.updateItemQuery).not.toHaveBeenCalled();
  });

  it("rejects a payload that isn't an object", async () => {
    const result = await updateItem("item-1", "nope");

    expect(result.success).toBe(false);
    expect(mocks.updateItemQuery).not.toHaveBeenCalled();
  });

  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    const result = await updateItem("item-1", input);

    expect(result).toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.updateItemQuery).not.toHaveBeenCalled();
  });

  it("rejects a non-string item id", async () => {
    const result = await updateItem(42 as unknown as string, input);

    expect(result).toEqual({ success: false, error: "Item not found." });
    expect(mocks.updateItemQuery).not.toHaveBeenCalled();
  });

  it("passes the session user and parsed data to the query", async () => {
    mocks.updateItemQuery.mockResolvedValue(updated);

    await updateItem("item-1", input);

    expect(mocks.updateItemQuery).toHaveBeenCalledWith("user-1", "item-1", {
      title: "useAuth Hook",
      description: null,
      content: "export function useAuth() {}",
      url: undefined,
      language: "typescript",
      tags: ["auth", "react"],
    });
  });

  it("returns not found when the item doesn't exist or isn't the user's", async () => {
    mocks.updateItemQuery.mockResolvedValue(null);

    await expect(updateItem("item-1", input)).resolves.toEqual({
      success: false,
      error: "Item not found.",
    });
  });

  it("returns the updated item with ISO date strings", async () => {
    mocks.updateItemQuery.mockResolvedValue(updated);

    const result = await updateItem("item-1", input);

    expect(result).toEqual({
      success: true,
      data: {
        ...updated,
        createdAt: "2026-01-15T10:00:00.000Z",
        updatedAt: "2026-02-01T10:00:00.000Z",
      },
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.updateItemQuery.mockRejectedValue(new Error("db down"));

    await expect(updateItem("item-1", input)).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});

describe("deleteItem", () => {
  it("returns an error when signed out without touching the database", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(deleteItem("item-1")).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.deleteItemQuery).not.toHaveBeenCalled();
  });

  it("rejects a missing or non-string item id", async () => {
    for (const itemId of ["", 42, null]) {
      const result = await deleteItem(itemId as unknown as string);
      expect(result).toEqual({ success: false, error: "Item not found." });
    }
    expect(mocks.deleteItemQuery).not.toHaveBeenCalled();
  });

  it("deletes the item for the session user", async () => {
    mocks.deleteItemQuery.mockResolvedValue(true);

    const result = await deleteItem("item-1");

    expect(mocks.deleteItemQuery).toHaveBeenCalledWith("user-1", "item-1");
    expect(result).toEqual({ success: true, data: { id: "item-1" } });
  });

  it("returns not found when the item doesn't exist or isn't the user's", async () => {
    mocks.deleteItemQuery.mockResolvedValue(false);

    await expect(deleteItem("item-1")).resolves.toEqual({
      success: false,
      error: "Item not found.",
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.deleteItemQuery.mockRejectedValue(new Error("db down"));

    await expect(deleteItem("item-1")).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});
