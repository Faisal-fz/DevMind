import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  getSearchItems: vi.fn(),
  getCollections: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db/items", () => ({ getSearchItems: mocks.getSearchItems }));
vi.mock("@/lib/db/collections", () => ({ getCollections: mocks.getCollections }));

import { getSearchData } from "./search";

const item = { id: "item-1", title: "useAuth", typeName: "snippet", preview: "export function" };

beforeEach(() => {
  mocks.auth.mockResolvedValue({ user: { id: "user-1" } });
});

describe("getSearchData", () => {
  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(getSearchData()).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.getSearchItems).not.toHaveBeenCalled();
    expect(mocks.getCollections).not.toHaveBeenCalled();
  });

  it("returns the session user's items and collections with only the searchable fields", async () => {
    mocks.getSearchItems.mockResolvedValue([item]);
    mocks.getCollections.mockResolvedValue([
      {
        id: "col-1",
        name: "React",
        description: "Hooks",
        isFavorite: true,
        itemCount: 3,
        types: [{ id: "type-1", name: "snippet", itemCount: 3 }],
      },
    ]);

    await expect(getSearchData()).resolves.toEqual({
      success: true,
      data: { items: [item], collections: [{ id: "col-1", name: "React", itemCount: 3 }] },
    });
    expect(mocks.getSearchItems).toHaveBeenCalledWith("user-1");
    expect(mocks.getCollections).toHaveBeenCalledWith("user-1");
  });

  it("returns empty lists for a user with no items or collections", async () => {
    mocks.getSearchItems.mockResolvedValue([]);
    mocks.getCollections.mockResolvedValue([]);

    await expect(getSearchData()).resolves.toEqual({
      success: true,
      data: { items: [], collections: [] },
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getSearchItems.mockResolvedValue([]);
    mocks.getCollections.mockRejectedValue(new Error("db down"));

    await expect(getSearchData()).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});
