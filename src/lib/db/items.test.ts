import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findFirst: vi.fn(), update: vi.fn(), deleteMany: vi.fn() }));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    item: { findFirst: mocks.findFirst, update: mocks.update, deleteMany: mocks.deleteMany },
  },
}));

import { deleteItem, getItemDetail, updateItem } from "./items";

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

describe("updateItem", () => {
  const data = {
    title: "useAuth",
    description: null,
    content: "new content",
    url: "https://example.com",
    language: "tsx",
    tags: ["auth", "hooks"],
  };

  function updateCall() {
    return mocks.update.mock.calls[0][0];
  }

  it("returns null and changes nothing when the item isn't the user's", async () => {
    mocks.findFirst.mockResolvedValue(null);

    await expect(updateItem("user-2", "item-1", data)).resolves.toBeNull();
    expect(mocks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "item-1", userId: "user-2" } }),
    );
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("replaces all tags with connect-or-create", async () => {
    mocks.findFirst.mockResolvedValue({ itemType: { name: "snippet" } });
    mocks.update.mockResolvedValue(row);

    await updateItem("user-1", "item-1", data);

    expect(updateCall().where).toEqual({ id: "item-1" });
    expect(updateCall().data.tags).toEqual({
      set: [],
      connectOrCreate: [
        { where: { name: "auth" }, create: { name: "auth" } },
        { where: { name: "hooks" }, create: { name: "hooks" } },
      ],
    });
  });

  it("saves content and language for a snippet but ignores the URL", async () => {
    mocks.findFirst.mockResolvedValue({ itemType: { name: "snippet" } });
    mocks.update.mockResolvedValue(row);

    await updateItem("user-1", "item-1", data);

    expect(updateCall().data).toMatchObject({
      title: "useAuth",
      description: null,
      content: "new content",
      language: "tsx",
      url: undefined,
    });
  });

  it("saves only the URL for a link", async () => {
    mocks.findFirst.mockResolvedValue({ itemType: { name: "link" } });
    mocks.update.mockResolvedValue(row);

    await updateItem("user-1", "item-1", data);

    expect(updateCall().data).toMatchObject({
      content: undefined,
      language: undefined,
      url: "https://example.com",
    });
  });

  it("saves content but not language for a prompt", async () => {
    mocks.findFirst.mockResolvedValue({ itemType: { name: "prompt" } });
    mocks.update.mockResolvedValue(row);

    await updateItem("user-1", "item-1", data);

    expect(updateCall().data).toMatchObject({ content: "new content", language: undefined });
  });

  it("returns the updated item flattened like getItemDetail", async () => {
    mocks.findFirst.mockResolvedValue({ itemType: { name: "snippet" } });
    mocks.update.mockResolvedValue(row);

    const item = await updateItem("user-1", "item-1", data);

    expect(item).toMatchObject({
      id: "item-1",
      typeName: "snippet",
      tags: ["auth", "react"],
      collections: [{ id: "col-1", name: "React Patterns" }],
    });
  });
});

describe("deleteItem", () => {
  it("deletes only when the item id and owner match", async () => {
    mocks.deleteMany.mockResolvedValue({ count: 1 });

    await deleteItem("user-1", "item-1");

    expect(mocks.deleteMany).toHaveBeenCalledWith({ where: { id: "item-1", userId: "user-1" } });
  });

  it("returns true when the item was deleted", async () => {
    mocks.deleteMany.mockResolvedValue({ count: 1 });

    await expect(deleteItem("user-1", "item-1")).resolves.toBe(true);
  });

  it("returns false when the item doesn't exist or belongs to someone else", async () => {
    mocks.deleteMany.mockResolvedValue({ count: 0 });

    await expect(deleteItem("user-2", "item-1")).resolves.toBe(false);
  });
});
