import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  collectionFindMany: vi.fn(),
  collectionCount: vi.fn(),
  collectionCreate: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    collection: {
      findMany: mocks.collectionFindMany,
      count: mocks.collectionCount,
      create: mocks.collectionCreate,
    },
  },
}));

import {
  createCollection,
  getCollectionStats,
  getRecentCollections,
  getSidebarCollections,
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
