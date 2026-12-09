import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  collectionFindMany: vi.fn(),
  collectionCount: vi.fn(),
  collectionCreate: vi.fn(),
  collectionFindFirst: vi.fn(),
  collectionUpdateMany: vi.fn(),
  collectionDeleteMany: vi.fn(),
  getCollectionItems: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    collection: {
      findMany: mocks.collectionFindMany,
      findFirst: mocks.collectionFindFirst,
      count: mocks.collectionCount,
      create: mocks.collectionCreate,
      updateMany: mocks.collectionUpdateMany,
      deleteMany: mocks.collectionDeleteMany,
    },
  },
}));

vi.mock("@/lib/db/items", () => ({ getCollectionItems: mocks.getCollectionItems }));

import {
  areUserCollections,
  createCollection,
  deleteCollection,
  getCollectionDetail,
  getCollectionOptions,
  getCollections,
  getCollectionsPage,
  getCollectionStats,
  getRecentCollections,
  getSidebarCollections,
  toggleCollectionFavorite,
  updateCollection,
} from "./collections";

const row = {
  id: "col-1",
  name: "React",
  description: null,
  isFavorite: false,
  items: [
    { item: { itemType: { id: "t-note", name: "note" } } },
    { item: { itemType: { id: "t-snippet", name: "snippet" } } },
    { item: { itemType: { id: "t-snippet", name: "snippet" } } },
  ],
};

describe("getRecentCollections", () => {
  it("loads the user's collections and summarizes their types", async () => {
    mocks.collectionFindMany.mockResolvedValue([row]);

    const result = await getRecentCollections("user-1");

    expect(mocks.collectionFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-1" }, orderBy: { createdAt: "desc" } }),
    );
    expect(result).toEqual([
      {
        id: "col-1",
        name: "React",
        description: null,
        isFavorite: false,
        itemCount: 3,
        types: [
          { id: "t-snippet", name: "snippet", itemCount: 2 },
          { id: "t-note", name: "note", itemCount: 1 },
        ],
      },
    ]);
  });
});

describe("getCollections", () => {
  it("loads all of the user's collections, favorites first then by name", async () => {
    mocks.collectionFindMany.mockResolvedValue([row]);

    const result = await getCollections("user-1");

    const args = mocks.collectionFindMany.mock.calls[0][0];
    expect(args.where).toEqual({ userId: "user-1" });
    expect(args.orderBy).toEqual([{ isFavorite: "desc" }, { name: "asc" }]);
    expect(args).not.toHaveProperty("take");
    expect(result).toEqual([expect.objectContaining({ id: "col-1", itemCount: 3 })]);
  });

  it("returns an empty list when the user has no collections", async () => {
    mocks.collectionFindMany.mockResolvedValue([]);

    expect(await getCollections("user-1")).toEqual([]);
  });
});

describe("getCollectionsPage", () => {
  it("loads one page of collections in the same order and counts all of them", async () => {
    mocks.collectionFindMany.mockResolvedValue([row]);
    mocks.collectionCount.mockResolvedValue(25);

    const result = await getCollectionsPage("user-1", { page: 2, perPage: 21 });

    expect(mocks.collectionFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1" },
        orderBy: [{ isFavorite: "desc" }, { name: "asc" }],
        skip: 21,
        take: 21,
      }),
    );
    expect(mocks.collectionCount).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(result).toEqual({
      items: [expect.objectContaining({ id: "col-1", itemCount: 3 })],
      total: 25,
    });
  });
});

describe("getCollectionDetail", () => {
  const collection = { id: "col-1", name: "React", description: "Hooks", isFavorite: true };

  const page = { page: 2, perPage: 21 };

  it("returns the user's collection with one page of items and the total item count", async () => {
    const items = [{ id: "item-1", title: "useAuth" }];
    mocks.collectionFindFirst.mockResolvedValue(collection);
    mocks.getCollectionItems.mockResolvedValue({ items, total: 22 });

    const result = await getCollectionDetail("user-1", "col-1", page);

    expect(mocks.collectionFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "col-1", userId: "user-1" } }),
    );
    expect(mocks.getCollectionItems).toHaveBeenCalledWith("user-1", "col-1", page);
    expect(result).toEqual({ ...collection, items, itemCount: 22 });
  });

  it("returns null without loading items when the collection is missing or another user's", async () => {
    mocks.collectionFindFirst.mockResolvedValue(null);

    expect(await getCollectionDetail("user-1", "col-other", page)).toBeNull();
    expect(mocks.getCollectionItems).not.toHaveBeenCalled();
  });
});

describe("getSidebarCollections", () => {
  it("splits favorites and recent collections for the user", async () => {
    mocks.collectionFindMany.mockResolvedValueOnce([]).mockResolvedValueOnce([row]);

    const result = await getSidebarCollections("user-1");

    expect(mocks.collectionFindMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ where: { userId: "user-1", isFavorite: true } }),
    );
    expect(mocks.collectionFindMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ where: { userId: "user-1", isFavorite: false } }),
    );
    expect(result.favorites).toEqual([]);
    expect(result.recent.map((collection) => collection.id)).toEqual(["col-1"]);
  });
});

describe("getCollectionStats", () => {
  it("counts the user's collections and favorites", async () => {
    mocks.collectionCount.mockResolvedValueOnce(5).mockResolvedValueOnce(2);

    await expect(getCollectionStats("user-1")).resolves.toEqual({
      collections: 5,
      favoriteCollections: 2,
    });
    expect(mocks.collectionCount).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(mocks.collectionCount).toHaveBeenCalledWith({
      where: { userId: "user-1", isFavorite: true },
    });
  });
});

describe("getCollectionOptions", () => {
  it("lists the user's collections, favorites first then by name", async () => {
    const options = [{ id: "col-1", name: "React" }];
    mocks.collectionFindMany.mockResolvedValue(options);

    await expect(getCollectionOptions("user-1")).resolves.toEqual(options);
    expect(mocks.collectionFindMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      orderBy: [{ isFavorite: "desc" }, { name: "asc" }],
      select: { id: true, name: true },
    });
  });
});

describe("areUserCollections", () => {
  it("is true without a query for an empty list", async () => {
    await expect(areUserCollections("user-1", [])).resolves.toBe(true);
    expect(mocks.collectionCount).not.toHaveBeenCalled();
  });

  it("is true when every id is one of the user's collections", async () => {
    mocks.collectionCount.mockResolvedValue(2);

    await expect(areUserCollections("user-1", ["col-1", "col-2"])).resolves.toBe(true);
    expect(mocks.collectionCount).toHaveBeenCalledWith({
      where: { id: { in: ["col-1", "col-2"] }, userId: "user-1" },
    });
  });

  it("is false when any id is missing or another user's", async () => {
    mocks.collectionCount.mockResolvedValue(1);

    await expect(areUserCollections("user-1", ["col-1", "col-9"])).resolves.toBe(false);
  });
});

describe("createCollection", () => {
  it("creates the collection for the user", async () => {
    const created = { id: "col-2", name: "Python", description: "Scripts", isFavorite: false };
    mocks.collectionCreate.mockResolvedValue(created);

    const result = await createCollection("user-1", { name: "Python", description: "Scripts" });

    expect(result).toEqual(created);
    expect(mocks.collectionCreate).toHaveBeenCalledWith({
      data: { name: "Python", description: "Scripts", user: { connect: { id: "user-1" } } },
      select: { id: true, name: true, description: true, isFavorite: true },
    });
  });
});

describe("updateCollection", () => {
  const data = { name: "Python", description: null };

  it("updates the user's collection and returns it", async () => {
    const updated = { id: "col-1", name: "Python", description: null, isFavorite: true };
    mocks.collectionUpdateMany.mockResolvedValue({ count: 1 });
    mocks.collectionFindFirst.mockResolvedValue(updated);

    await expect(updateCollection("user-1", "col-1", data)).resolves.toEqual(updated);
    expect(mocks.collectionUpdateMany).toHaveBeenCalledWith({
      where: { id: "col-1", userId: "user-1" },
      data: { name: "Python", description: null },
    });
    expect(mocks.collectionFindFirst).toHaveBeenCalledWith({
      where: { id: "col-1", userId: "user-1" },
      select: { id: true, name: true, description: true, isFavorite: true },
    });
  });

  it("returns null when the collection is missing or another user's", async () => {
    mocks.collectionUpdateMany.mockResolvedValue({ count: 0 });

    await expect(updateCollection("user-1", "col-9", data)).resolves.toBeNull();
    expect(mocks.collectionFindFirst).not.toHaveBeenCalled();
  });
});

describe("deleteCollection", () => {
  it("deletes only the user's collection", async () => {
    mocks.collectionDeleteMany.mockResolvedValue({ count: 1 });

    await expect(deleteCollection("user-1", "col-1")).resolves.toBe(true);
    expect(mocks.collectionDeleteMany).toHaveBeenCalledWith({
      where: { id: "col-1", userId: "user-1" },
    });
  });

  it("returns false when nothing was deleted", async () => {
    mocks.collectionDeleteMany.mockResolvedValue({ count: 0 });

    await expect(deleteCollection("user-1", "col-9")).resolves.toBe(false);
  });
});

describe("toggleCollectionFavorite", () => {
  const updatedAt = new Date("2026-02-01T10:00:00Z");

  it("flips the stored value, owner-scoped, and keeps updatedAt", async () => {
    mocks.collectionFindFirst.mockResolvedValue({ isFavorite: true, updatedAt });
    mocks.collectionUpdateMany.mockResolvedValue({ count: 1 });

    await expect(toggleCollectionFavorite("user-1", "col-1")).resolves.toEqual({
      isFavorite: false,
    });
    expect(mocks.collectionFindFirst).toHaveBeenCalledWith({
      where: { id: "col-1", userId: "user-1" },
      select: { isFavorite: true, updatedAt: true },
    });
    expect(mocks.collectionUpdateMany).toHaveBeenCalledWith({
      where: { id: "col-1", userId: "user-1" },
      data: { isFavorite: false, updatedAt },
    });
  });

  it("returns null and updates nothing when the collection doesn't exist or isn't the user's", async () => {
    mocks.collectionFindFirst.mockResolvedValue(null);

    await expect(toggleCollectionFavorite("user-1", "col-9")).resolves.toBeNull();
    expect(mocks.collectionUpdateMany).not.toHaveBeenCalled();
  });

  it("returns null when the collection was deleted before the update", async () => {
    mocks.collectionFindFirst.mockResolvedValue({ isFavorite: false, updatedAt });
    mocks.collectionUpdateMany.mockResolvedValue({ count: 0 });

    await expect(toggleCollectionFavorite("user-1", "col-1")).resolves.toBeNull();
  });
});
