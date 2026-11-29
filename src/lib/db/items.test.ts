import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findFirst: vi.fn() }));

vi.mock("@/lib/prisma", () => ({ prisma: { item: { findFirst: mocks.findFirst } } }));

import { getItemDetail } from "./items";

const createdAt = new Date("2026-01-15T10:00:00Z");
const updatedAt = new Date("2026-02-01T10:00:00Z");

const row = {
  id: "item-1",
  title: "useAuth Hook",
  contentType: "TEXT",
  content: "export function useAuth() {}",
  fileUrl: null,
  fileName: null,
  fileSize: null,
  url: null,
  description: "Custom auth hook",
  isFavorite: true,
  isPinned: false,
  language: "typescript",
  createdAt,
  updatedAt,
  itemType: { name: "snippet" },
  tags: [{ name: "auth" }, { name: "react" }],
  collections: [{ collection: { id: "col-1", name: "React Patterns" } }],
};

describe("getItemDetail", () => {
  it("scopes the lookup to the item id and its owner", async () => {
    mocks.findFirst.mockResolvedValue(null);

    await getItemDetail("user-1", "item-1");

    expect(mocks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "item-1", userId: "user-1" } }),
    );
  });

  it("returns null when the item doesn't exist or belongs to someone else", async () => {
    mocks.findFirst.mockResolvedValue(null);

    await expect(getItemDetail("user-2", "item-1")).resolves.toBeNull();
  });

  it("flattens the type, tags and collections", async () => {
    mocks.findFirst.mockResolvedValue(row);

    await expect(getItemDetail("user-1", "item-1")).resolves.toEqual({
      id: "item-1",
      title: "useAuth Hook",
      contentType: "TEXT",
      content: "export function useAuth() {}",
      fileUrl: null,
      fileName: null,
      fileSize: null,
      url: null,
      description: "Custom auth hook",
      isFavorite: true,
      isPinned: false,
      language: "typescript",
      createdAt,
      updatedAt,
      typeName: "snippet",
      tags: ["auth", "react"],
      collections: [{ id: "col-1", name: "React Patterns" }],
    });
  });

  it("returns empty arrays when the item has no tags or collections", async () => {
    mocks.findFirst.mockResolvedValue({ ...row, tags: [], collections: [] });

    const item = await getItemDetail("user-1", "item-1");

    expect(item?.tags).toEqual([]);
    expect(item?.collections).toEqual([]);
  });
});
