import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
  deleteMany: vi.fn(),
  updateMany: vi.fn(),
  count: vi.fn(),
  findMany: vi.fn(),
  findFirstType: vi.fn(),
  findManyTypes: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    item: {
      findFirst: mocks.findFirst,
      update: mocks.update,
      create: mocks.create,
      deleteMany: mocks.deleteMany,
      updateMany: mocks.updateMany,
      count: mocks.count,
      findMany: mocks.findMany,
    },
    itemType: { findFirst: mocks.findFirstType, findMany: mocks.findManyTypes },
  },
}));

import {
  createItem,
  deleteItem,
  getCollectionItems,
  getFileItems,
  getFileItemsPage,
  getItemDetail,
  getItemFile,
  getItemsByType,
  getItemsByTypePage,
  getItemStats,
  getPinnedItems,
  getRecentItems,
  getSearchItems,
  getSystemItemTypes,
  getUserFileKeys,
  isFileKeyInUse,
  moveItemsToFolder,
  toggleItemFavorite,
  toggleItemPin,
  toItemSummary,
  updateItem,
} from "./items";
import { DASHBOARD_RECENT_ITEMS_LIMIT } from "@/lib/constants/pagination";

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
  folder: null,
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
      hasFile: false,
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
      folder: null,
    });
  });

  it("returns hasFile instead of the R2 key", async () => {
    mocks.findFirst.mockResolvedValue({
      ...row,
      contentType: "FILE",
      content: null,
      fileUrl: "users/user-1/abc.pdf",
      fileName: "report.pdf",
      fileSize: 1024,
    });

    const item = await getItemDetail("user-1", "item-1");

    expect(item?.hasFile).toBe(true);
    expect(item).not.toHaveProperty("fileUrl");
  });

  it("includes the item's folder", async () => {
    const folder = { id: "folder-1", name: "Screenshots", color: "blue" };
    mocks.findFirst.mockResolvedValue({ ...row, folder });

    const item = await getItemDetail("user-1", "item-1");

    expect(item?.folder).toEqual(folder);
    expect(mocks.findFirst.mock.calls[0][0].select.folder).toEqual({
      select: { id: true, name: true, color: true },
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

  it("moves a file or image into a folder", async () => {
    mocks.findFirst.mockResolvedValue({ itemType: { name: "image" } });
    mocks.update.mockResolvedValue(row);

    await updateItem("user-1", "item-1", { ...data, folderId: "folder-1" });

    expect(updateCall().data.folder).toEqual({ connect: { id: "folder-1" } });
  });

  it("takes a file out of its folder for a null folder id", async () => {
    mocks.findFirst.mockResolvedValue({ itemType: { name: "file" } });
    mocks.update.mockResolvedValue(row);

    await updateItem("user-1", "item-1", { ...data, folderId: null });

    expect(updateCall().data.folder).toEqual({ disconnect: true });
  });

  it("leaves the folder alone when no folder id is given", async () => {
    mocks.findFirst.mockResolvedValue({ itemType: { name: "image" } });
    mocks.update.mockResolvedValue(row);

    await updateItem("user-1", "item-1", data);

    expect(updateCall().data.folder).toBeUndefined();
  });

  it("ignores a folder id for types that can't be in a folder", async () => {
    mocks.findFirst.mockResolvedValue({ itemType: { name: "snippet" } });
    mocks.update.mockResolvedValue(row);

    await updateItem("user-1", "item-1", { ...data, folderId: "folder-1" });

    expect(updateCall().data.folder).toBeUndefined();
  });

  it("replaces the item's collections, keeping links that stay selected", async () => {
    mocks.findFirst.mockResolvedValue({ itemType: { name: "snippet" } });
    mocks.update.mockResolvedValue(row);

    await updateItem("user-1", "item-1", { ...data, collectionIds: ["col-1", "col-2"] });

    expect(updateCall().data.collections).toEqual({
      deleteMany: { collectionId: { notIn: ["col-1", "col-2"] } },
      connectOrCreate: [
        {
          where: { itemId_collectionId: { itemId: "item-1", collectionId: "col-1" } },
          create: { collection: { connect: { id: "col-1" } } },
        },
        {
          where: { itemId_collectionId: { itemId: "item-1", collectionId: "col-2" } },
          create: { collection: { connect: { id: "col-2" } } },
        },
      ],
    });
  });

  it("removes the item from every collection for an empty list", async () => {
    mocks.findFirst.mockResolvedValue({ itemType: { name: "image" } });
    mocks.update.mockResolvedValue(row);

    await updateItem("user-1", "item-1", { ...data, collectionIds: [] });

    expect(updateCall().data.collections).toEqual({
      deleteMany: { collectionId: { notIn: [] } },
      connectOrCreate: [],
    });
  });

  it("leaves the collections alone when no collection ids are given", async () => {
    mocks.findFirst.mockResolvedValue({ itemType: { name: "snippet" } });
    mocks.update.mockResolvedValue(row);

    await updateItem("user-1", "item-1", data);

    expect(updateCall().data.collections).toBeUndefined();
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

describe("createItem", () => {
  const data = {
    type: "snippet" as const,
    title: "useAuth",
    description: "Auth hook",
    content: "export function useAuth() {}",
    url: "https://example.com",
    language: "tsx",
    tags: ["auth", "hooks"],
  };

  function createCall() {
    return mocks.create.mock.calls[0][0];
  }

  it("looks up the system item type by name", async () => {
    mocks.findFirstType.mockResolvedValue({ id: "type-snippet" });
    mocks.create.mockResolvedValue(row);

    await createItem("user-1", data);

    expect(mocks.findFirstType).toHaveBeenCalledWith(
      expect.objectContaining({ where: { name: "snippet", isSystem: true } }),
    );
  });

  it("returns null and creates nothing when the system type is missing", async () => {
    mocks.findFirstType.mockResolvedValue(null);

    await expect(createItem("user-1", data)).resolves.toBeNull();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("connects the user, type and tags", async () => {
    mocks.findFirstType.mockResolvedValue({ id: "type-snippet" });
    mocks.create.mockResolvedValue(row);

    await createItem("user-1", data);

    expect(createCall().data).toMatchObject({
      user: { connect: { id: "user-1" } },
      itemType: { connect: { id: "type-snippet" } },
      tags: {
        connectOrCreate: [
          { where: { name: "auth" }, create: { name: "auth" } },
          { where: { name: "hooks" }, create: { name: "hooks" } },
        ],
      },
    });
  });

  it("saves a snippet as text with content and language but no URL", async () => {
    mocks.findFirstType.mockResolvedValue({ id: "type-snippet" });
    mocks.create.mockResolvedValue(row);

    await createItem("user-1", data);

    expect(createCall().data).toMatchObject({
      title: "useAuth",
      description: "Auth hook",
      contentType: "TEXT",
      content: "export function useAuth() {}",
      language: "tsx",
      url: null,
    });
  });

  it("saves a link as a URL item without content or language", async () => {
    mocks.findFirstType.mockResolvedValue({ id: "type-link" });
    mocks.create.mockResolvedValue(row);

    await createItem("user-1", { ...data, type: "link" });

    expect(createCall().data).toMatchObject({
      contentType: "URL",
      content: null,
      language: null,
      url: "https://example.com",
    });
  });

  it("saves content but not language for a note, and missing values as null", async () => {
    mocks.findFirstType.mockResolvedValue({ id: "type-note" });
    mocks.create.mockResolvedValue(row);

    await createItem("user-1", {
      type: "note",
      title: "Note",
      description: undefined,
      content: "text",
      language: "tsx",
      tags: [],
    });

    expect(createCall().data).toMatchObject({
      description: null,
      contentType: "TEXT",
      content: "text",
      language: null,
      url: null,
      tags: { connectOrCreate: [] },
    });
  });

  it("links the item to the chosen collections", async () => {
    mocks.findFirstType.mockResolvedValue({ id: "type-snippet" });
    mocks.create.mockResolvedValue(row);

    await createItem("user-1", { ...data, collectionIds: ["col-1", "col-2"] });

    expect(createCall().data.collections).toEqual({
      create: [
        { collection: { connect: { id: "col-1" } } },
        { collection: { connect: { id: "col-2" } } },
      ],
    });
  });

  it("creates no collection links when none are chosen", async () => {
    mocks.findFirstType.mockResolvedValue({ id: "type-snippet" });
    mocks.create.mockResolvedValue(row);

    await createItem("user-1", data);

    expect(createCall().data.collections).toEqual({ create: [] });
  });

  it("returns the created item flattened like getItemDetail", async () => {
    mocks.findFirstType.mockResolvedValue({ id: "type-snippet" });
    mocks.create.mockResolvedValue(row);

    await expect(createItem("user-1", data)).resolves.toMatchObject({
      id: "item-1",
      typeName: "snippet",
      tags: ["auth", "react"],
      collections: [{ id: "col-1", name: "React Patterns" }],
    });
  });
});

describe("createItem with a file", () => {
  const data = {
    type: "image" as const,
    title: "Logo",
    description: undefined,
    content: "ignored",
    url: "https://ignored.example",
    language: "tsx",
    tags: [],
  };
  const file = { key: "users/user-1/abc.png", name: "logo.png", size: 2048 };

  it("saves the key, name and size as a FILE item with no text fields", async () => {
    mocks.findFirstType.mockResolvedValue({ id: "type-image" });
    mocks.create.mockResolvedValue(row);

    await createItem("user-1", data, file);

    expect(mocks.create.mock.calls[0][0].data).toMatchObject({
      contentType: "FILE",
      fileUrl: "users/user-1/abc.png",
      fileName: "logo.png",
      fileSize: 2048,
      content: null,
      language: null,
      url: null,
    });
  });

  it("puts the item in the chosen folder", async () => {
    mocks.findFirstType.mockResolvedValue({ id: "type-image" });
    mocks.create.mockResolvedValue(row);

    await createItem("user-1", { ...data, folderId: "folder-1" }, file);

    expect(mocks.create.mock.calls[0][0].data.folder).toEqual({ connect: { id: "folder-1" } });
  });

  it("doesn't connect a folder when none is chosen", async () => {
    mocks.findFirstType.mockResolvedValue({ id: "type-image" });
    mocks.create.mockResolvedValue(row);

    await createItem("user-1", { ...data, folderId: null }, file);

    expect(mocks.create.mock.calls[0][0].data.folder).toBeUndefined();
  });

  it("ignores a folder id for types that can't be in a folder", async () => {
    mocks.findFirstType.mockResolvedValue({ id: "type-note" });
    mocks.create.mockResolvedValue(row);

    await createItem("user-1", { ...data, type: "note", folderId: "folder-1" });

    expect(mocks.create.mock.calls[0][0].data.folder).toBeUndefined();
  });

  it("leaves the file fields null for items without a file", async () => {
    mocks.findFirstType.mockResolvedValue({ id: "type-note" });
    mocks.create.mockResolvedValue(row);

    await createItem("user-1", { ...data, type: "note" });

    expect(mocks.create.mock.calls[0][0].data).toMatchObject({
      contentType: "TEXT",
      fileUrl: null,
      fileName: null,
      fileSize: null,
    });
  });
});

describe("moveItemsToFolder", () => {
  it("moves only the user's file and image items and returns the count", async () => {
    mocks.updateMany.mockResolvedValue({ count: 2 });

    await expect(moveItemsToFolder("user-1", ["a", "b"], "folder-1")).resolves.toBe(2);
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: {
        id: { in: ["a", "b"] },
        userId: "user-1",
        itemType: { name: { in: ["image", "file"] }, isSystem: true },
      },
      data: { folderId: "folder-1" },
    });
  });

  it("takes items out of their folders with null", async () => {
    mocks.updateMany.mockResolvedValue({ count: 1 });

    await moveItemsToFolder("user-1", ["a"], null);

    expect(mocks.updateMany.mock.calls[0][0].data).toEqual({ folderId: null });
  });
});

describe("deleteItem", () => {
  it("looks up and deletes only when the item id and owner match", async () => {
    mocks.findFirst.mockResolvedValue({ fileUrl: null });
    mocks.deleteMany.mockResolvedValue({ count: 1 });

    await deleteItem("user-1", "item-1");

    expect(mocks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "item-1", userId: "user-1" } }),
    );
    expect(mocks.deleteMany).toHaveBeenCalledWith({ where: { id: "item-1", userId: "user-1" } });
  });

  it("returns the deleted item's file key", async () => {
    mocks.findFirst.mockResolvedValue({ fileUrl: "users/user-1/abc.pdf" });
    mocks.deleteMany.mockResolvedValue({ count: 1 });

    await expect(deleteItem("user-1", "item-1")).resolves.toEqual({
      fileKey: "users/user-1/abc.pdf",
    });
  });

  it("returns a null file key for items without a file", async () => {
    mocks.findFirst.mockResolvedValue({ fileUrl: null });
    mocks.deleteMany.mockResolvedValue({ count: 1 });

    await expect(deleteItem("user-1", "item-1")).resolves.toEqual({ fileKey: null });
  });

  it("returns null and deletes nothing when the item doesn't exist or belongs to someone else", async () => {
    mocks.findFirst.mockResolvedValue(null);

    await expect(deleteItem("user-2", "item-1")).resolves.toBeNull();
    expect(mocks.deleteMany).not.toHaveBeenCalled();
  });

  it("returns null when another request deleted it first", async () => {
    mocks.findFirst.mockResolvedValue({ fileUrl: "users/user-1/abc.pdf" });
    mocks.deleteMany.mockResolvedValue({ count: 0 });

    await expect(deleteItem("user-1", "item-1")).resolves.toBeNull();
  });
});

describe("getItemFile", () => {
  it("only looks at the user's FILE items", async () => {
    mocks.findFirst.mockResolvedValue(null);

    await expect(getItemFile("user-2", "item-1")).resolves.toBeNull();
    expect(mocks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "item-1", userId: "user-2", contentType: "FILE" } }),
    );
  });

  it("returns the key, file name and type", async () => {
    mocks.findFirst.mockResolvedValue({
      fileUrl: "users/user-1/abc.png",
      fileName: "logo.png",
      itemType: { name: "image" },
    });

    await expect(getItemFile("user-1", "item-1")).resolves.toEqual({
      key: "users/user-1/abc.png",
      fileName: "logo.png",
      typeName: "image",
    });
  });

  it("returns null when the item has no stored file", async () => {
    mocks.findFirst.mockResolvedValue({ fileUrl: null, fileName: null, itemType: { name: "file" } });

    await expect(getItemFile("user-1", "item-1")).resolves.toBeNull();
  });

  it("falls back to a generic download name", async () => {
    mocks.findFirst.mockResolvedValue({
      fileUrl: "users/user-1/abc.pdf",
      fileName: null,
      itemType: { name: "file" },
    });

    await expect(getItemFile("user-1", "item-1")).resolves.toMatchObject({ fileName: "download" });
  });
});

describe("isFileKeyInUse", () => {
  it("checks whether any item already uses the key", async () => {
    mocks.count.mockResolvedValue(1);

    await expect(isFileKeyInUse("users/user-1/abc.pdf")).resolves.toBe(true);
    expect(mocks.count).toHaveBeenCalledWith({ where: { fileUrl: "users/user-1/abc.pdf" } });

    mocks.count.mockResolvedValue(0);
    await expect(isFileKeyInUse("users/user-1/abc.pdf")).resolves.toBe(false);
  });
});

describe("getFileItems", () => {
  it("returns the user's file items, pinned first then most recently updated", async () => {
    const fileRow = {
      id: "item-2",
      title: "Config",
      fileName: "config.yaml",
      fileSize: 2048,
      isFavorite: false,
      isPinned: true,
      createdAt,
    };
    mocks.findMany.mockResolvedValue([
      { ...fileRow, fileUrl: "users/user-1/abc.yaml" },
      { ...fileRow, id: "item-3", fileUrl: null },
    ]);

    await expect(getFileItems("user-1")).resolves.toEqual([
      { ...fileRow, hasFile: true },
      { ...fileRow, id: "item-3", hasFile: false },
    ]);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1", itemType: { name: "file", isSystem: true } },
        orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
      }),
    );
  });

  it("limits the list to unfiled files when folderId is null", async () => {
    mocks.findMany.mockResolvedValue([]);

    await getFileItems("user-1", { folderId: null });

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1", itemType: { name: "file", isSystem: true }, folderId: null },
      }),
    );
  });

  it("limits the list to one folder's files", async () => {
    mocks.findMany.mockResolvedValue([]);

    await getFileItems("user-1", { folderId: "folder-1" });

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ folderId: "folder-1" }),
      }),
    );
  });
});

describe("getItemsByType", () => {
  it("doesn't filter by folder by default", async () => {
    mocks.findMany.mockResolvedValue([]);

    await getItemsByType("user-1", "snippet");

    const { where } = mocks.findMany.mock.calls[0][0];
    expect(where).toEqual({ userId: "user-1", itemType: { name: "snippet", isSystem: true } });
    expect(where).not.toHaveProperty("folderId");
  });

  it("filters by folder when asked", async () => {
    mocks.findMany.mockResolvedValue([]);

    await getItemsByType("user-1", "image", { folderId: null });

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1", itemType: { name: "image", isSystem: true }, folderId: null },
      }),
    );
  });
});

describe("getCollectionItems", () => {
  it("loads the user's items in the collection, pinned first then most recently updated", async () => {
    mocks.findMany.mockResolvedValue([
      {
        id: "item-1",
        title: "useAuth Hook",
        description: null,
        isFavorite: false,
        isPinned: true,
        updatedAt,
        contentType: "TEXT",
        content: "code",
        url: null,
        fileUrl: null,
        itemType: { name: "snippet" },
        tags: [{ name: "react" }],
      },
    ]);

    mocks.count.mockResolvedValue(30);

    const result = await getCollectionItems("user-1", "col-1", { page: 2, perPage: 21 });

    const where = { userId: "user-1", collections: { some: { collectionId: "col-1" } } };
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where,
        orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
        skip: 21,
        take: 21,
      }),
    );
    expect(mocks.count).toHaveBeenCalledWith({ where });
    expect(result).toEqual({
      items: [
        expect.objectContaining({ id: "item-1", typeName: "snippet", tags: ["react"], copyText: "code" }),
      ],
      total: 30,
    });
  });
});

describe("getItemsByTypePage", () => {
  it("loads one page of the type's items and counts all of them with the same filter", async () => {
    mocks.findMany.mockResolvedValue([]);
    mocks.count.mockResolvedValue(0);

    const result = await getItemsByTypePage("user-1", "image", { folderId: null }, { page: 1, perPage: 21 });

    const where = { userId: "user-1", itemType: { name: "image", isSystem: true }, folderId: null };
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where,
        orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
        skip: 0,
        take: 21,
      }),
    );
    expect(mocks.count).toHaveBeenCalledWith({ where });
    expect(result).toEqual({ items: [], total: 0 });
  });

  it("skips the earlier pages", async () => {
    mocks.findMany.mockResolvedValue([]);
    mocks.count.mockResolvedValue(50);

    await getItemsByTypePage("user-1", "snippet", {}, { page: 3, perPage: 21 });

    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 42, take: 21 }));
  });
});

describe("getFileItemsPage", () => {
  it("loads one page of file rows without exposing the R2 key", async () => {
    const fileRow = {
      id: "item-2",
      title: "Config",
      fileName: "config.yaml",
      fileSize: 2048,
      isFavorite: false,
      isPinned: false,
      createdAt,
    };
    mocks.findMany.mockResolvedValue([{ ...fileRow, fileUrl: "users/user-1/abc.yaml" }]);
    mocks.count.mockResolvedValue(22);

    const result = await getFileItemsPage("user-1", { folderId: null }, { page: 2, perPage: 21 });

    const where = { userId: "user-1", itemType: { name: "file", isSystem: true }, folderId: null };
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where, skip: 21, take: 21 }),
    );
    expect(mocks.count).toHaveBeenCalledWith({ where });
    expect(result).toEqual({ items: [{ ...fileRow, hasFile: true }], total: 22 });
  });
});

describe("toItemSummary", () => {
  const summaryRow = {
    id: "item-1",
    title: "useAuth Hook",
    description: null,
    isFavorite: false,
    isPinned: false,
    updatedAt,
    contentType: "TEXT" as const,
    content: "export function useAuth() {}",
    url: null,
    fileUrl: null,
    itemType: { name: "snippet" },
    tags: [{ name: "auth" }],
  };

  it("copies the text content of text items", () => {
    expect(toItemSummary(summaryRow)).toEqual({
      id: "item-1",
      title: "useAuth Hook",
      description: null,
      isFavorite: false,
      isPinned: false,
      updatedAt,
      typeName: "snippet",
      tags: ["auth"],
      copyText: "export function useAuth() {}",
      hasFile: false,
    });
  });

  it("copies the link of URL items", () => {
    const summary = toItemSummary({
      ...summaryRow,
      contentType: "URL",
      content: null,
      url: "https://example.com",
      itemType: { name: "link" },
    });

    expect(summary).toMatchObject({ copyText: "https://example.com", hasFile: false });
  });

  it("flags stored files without exposing the key", () => {
    const summary = toItemSummary({
      ...summaryRow,
      contentType: "FILE",
      content: null,
      fileUrl: "users/user-1/abc.pdf",
      itemType: { name: "file" },
    });

    expect(summary).toMatchObject({ copyText: null, hasFile: true });
    expect(summary).not.toHaveProperty("fileUrl");
  });

  it("has nothing to copy for empty text items or files that were never stored", () => {
    expect(toItemSummary({ ...summaryRow, content: null })).toMatchObject({
      copyText: null,
      hasFile: false,
    });
    expect(
      toItemSummary({ ...summaryRow, contentType: "FILE", content: null, itemType: { name: "file" } }),
    ).toMatchObject({ copyText: null, hasFile: false });
  });
});

describe("dashboard and sidebar queries", () => {
  it("loads only the user's own pinned items", async () => {
    mocks.findMany.mockResolvedValue([]);

    await expect(getPinnedItems("user-1")).resolves.toEqual([]);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-1", isPinned: true } }),
    );
  });

  it("loads only the user's own recent items, up to the dashboard limit", async () => {
    mocks.findMany.mockResolvedValue([]);

    await expect(getRecentItems("user-1")).resolves.toEqual([]);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-1" }, take: DASHBOARD_RECENT_ITEMS_LIMIT }),
    );
  });

  it("counts only the user's own items", async () => {
    mocks.count.mockResolvedValueOnce(7).mockResolvedValueOnce(2);

    await expect(getItemStats("user-1")).resolves.toEqual({ items: 7, favoriteItems: 2 });
    expect(mocks.count).toHaveBeenNthCalledWith(1, { where: { userId: "user-1" } });
    expect(mocks.count).toHaveBeenNthCalledWith(2, {
      where: { userId: "user-1", isFavorite: true },
    });
  });

  it("counts only the user's own items per system type, in sidebar order", async () => {
    mocks.findManyTypes.mockResolvedValue([
      { id: "type-2", name: "prompt", _count: { items: 0 } },
      { id: "type-1", name: "snippet", _count: { items: 3 } },
    ]);

    await expect(getSystemItemTypes("user-1")).resolves.toEqual([
      { id: "type-1", name: "snippet", itemCount: 3 },
      { id: "type-2", name: "prompt", itemCount: 0 },
    ]);
    expect(mocks.findManyTypes).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isSystem: true },
        select: expect.objectContaining({
          _count: { select: { items: { where: { userId: "user-1" } } } },
        }),
      }),
    );
  });
});

describe("getUserFileKeys", () => {
  it("returns the keys of the user's stored files", async () => {
    mocks.findMany.mockResolvedValue([{ fileUrl: "users/user-1/a.pdf" }, { fileUrl: null }]);

    await expect(getUserFileKeys("user-1")).resolves.toEqual(["users/user-1/a.pdf"]);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1", contentType: "FILE", fileUrl: { not: null } },
      }),
    );
  });
});

describe("getSearchItems", () => {
  const row = { content: null, url: null, fileName: null };

  it("returns every item of the user, most recently updated first, with a preview by content type", async () => {
    mocks.findMany.mockResolvedValue([
      {
        ...row,
        id: "item-1",
        title: "useAuth",
        contentType: "TEXT",
        content: "export function\n  useAuth() {}",
        itemType: { name: "snippet" },
      },
      {
        ...row,
        id: "item-2",
        title: "Docs",
        contentType: "URL",
        url: "https://nextjs.org",
        content: "ignored",
        itemType: { name: "link" },
      },
      {
        ...row,
        id: "item-3",
        title: "Config",
        contentType: "FILE",
        fileName: "config.yaml",
        itemType: { name: "file" },
      },
      { ...row, id: "item-4", title: "Empty", contentType: "TEXT", itemType: { name: "note" } },
    ]);

    await expect(getSearchItems("user-1")).resolves.toEqual([
      { id: "item-1", title: "useAuth", typeName: "snippet", preview: "export function useAuth() {}" },
      { id: "item-2", title: "Docs", typeName: "link", preview: "https://nextjs.org" },
      { id: "item-3", title: "Config", typeName: "file", preview: "config.yaml" },
      { id: "item-4", title: "Empty", typeName: "note", preview: null },
    ]);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-1" }, orderBy: { updatedAt: "desc" } }),
    );
  });

  it("does not select the R2 key", async () => {
    mocks.findMany.mockResolvedValue([]);

    await getSearchItems("user-1");

    expect(mocks.findMany.mock.calls[0][0].select).not.toHaveProperty("fileUrl");
  });
});

describe("toggleItemFavorite", () => {
  it("flips the stored value, owner-scoped, and keeps updatedAt", async () => {
    mocks.findFirst.mockResolvedValue({ isFavorite: false, updatedAt });
    mocks.updateMany.mockResolvedValue({ count: 1 });

    await expect(toggleItemFavorite("user-1", "item-1")).resolves.toEqual({ isFavorite: true });
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: { id: "item-1", userId: "user-1" },
      select: { isFavorite: true, updatedAt: true },
    });
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "item-1", userId: "user-1" },
      data: { isFavorite: true, updatedAt },
    });
  });

  it("unfavorites a favorite item", async () => {
    mocks.findFirst.mockResolvedValue({ isFavorite: true, updatedAt });
    mocks.updateMany.mockResolvedValue({ count: 1 });

    await expect(toggleItemFavorite("user-1", "item-1")).resolves.toEqual({ isFavorite: false });
  });

  it("returns null and updates nothing when the item doesn't exist or isn't the user's", async () => {
    mocks.findFirst.mockResolvedValue(null);

    await expect(toggleItemFavorite("user-1", "item-9")).resolves.toBeNull();
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("returns null when the item was deleted before the update", async () => {
    mocks.findFirst.mockResolvedValue({ isFavorite: false, updatedAt });
    mocks.updateMany.mockResolvedValue({ count: 0 });

    await expect(toggleItemFavorite("user-1", "item-1")).resolves.toBeNull();
  });
});

describe("toggleItemPin", () => {
  it("flips the stored value, owner-scoped, and keeps updatedAt", async () => {
    mocks.findFirst.mockResolvedValue({ isPinned: false, updatedAt });
    mocks.updateMany.mockResolvedValue({ count: 1 });

    await expect(toggleItemPin("user-1", "item-1")).resolves.toEqual({ isPinned: true });
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: { id: "item-1", userId: "user-1" },
      select: { isPinned: true, updatedAt: true },
    });
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "item-1", userId: "user-1" },
      data: { isPinned: true, updatedAt },
    });
  });

  it("unpins a pinned item", async () => {
    mocks.findFirst.mockResolvedValue({ isPinned: true, updatedAt });
    mocks.updateMany.mockResolvedValue({ count: 1 });

    await expect(toggleItemPin("user-1", "item-1")).resolves.toEqual({ isPinned: false });
  });

  it("returns null and updates nothing when the item doesn't exist or isn't the user's", async () => {
    mocks.findFirst.mockResolvedValue(null);

    await expect(toggleItemPin("user-1", "item-9")).resolves.toBeNull();
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("returns null when the item was deleted before the update", async () => {
    mocks.findFirst.mockResolvedValue({ isPinned: false, updatedAt });
    mocks.updateMany.mockResolvedValue({ count: 0 });

    await expect(toggleItemPin("user-1", "item-1")).resolves.toBeNull();
  });
});
