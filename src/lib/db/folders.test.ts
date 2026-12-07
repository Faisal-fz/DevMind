import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  folderFindMany: vi.fn(),
  folderFindFirst: vi.fn(),
  folderCount: vi.fn(),
  folderCreate: vi.fn(),
  folderUpdate: vi.fn(),
  folderUpdateMany: vi.fn(),
  folderDeleteMany: vi.fn(),
  itemGroupBy: vi.fn(),
  itemDeleteMany: vi.fn(),
  transaction: vi.fn(),
  getItemsByType: vi.fn(),
  getFileItems: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    folder: {
      findMany: mocks.folderFindMany,
      findFirst: mocks.folderFindFirst,
      count: mocks.folderCount,
      create: mocks.folderCreate,
      update: mocks.folderUpdate,
      updateMany: mocks.folderUpdateMany,
      deleteMany: mocks.folderDeleteMany,
    },
    item: { groupBy: mocks.itemGroupBy, deleteMany: mocks.itemDeleteMany },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/db/items", () => ({
  getItemsByType: mocks.getItemsByType,
  getFileItems: mocks.getFileItems,
}));

import {
  createFolder,
  deleteFolder,
  deleteFolderWithItems,
  getFolderDetail,
  getFolderOptions,
  getFolders,
  getSidebarFolders,
  hasFolders,
  isFolderNameTaken,
  isUserFolder,
  toggleFolderFavorite,
  updateFolder,
} from "./folders";

const folder = { id: "folder-1", name: "Screenshots", color: "blue", isFavorite: false };

describe("getFolders", () => {
  it("returns the user's folders with per-type counts and the latest image as cover", async () => {
    mocks.folderFindMany.mockResolvedValue([
      { ...folder, isFavorite: true, items: [{ id: "image-9" }] },
      { ...folder, id: "folder-2", name: "Docs", items: [] },
    ]);
    mocks.itemGroupBy
      .mockResolvedValueOnce([{ folderId: "folder-1", _count: { _all: 3 } }])
      .mockResolvedValueOnce([
        { folderId: "folder-1", _count: { _all: 1 } },
        { folderId: "folder-2", _count: { _all: 2 } },
      ]);

    await expect(getFolders("user-1")).resolves.toEqual([
      { ...folder, isFavorite: true, imageCount: 3, fileCount: 1, coverImageId: "image-9" },
      { ...folder, id: "folder-2", name: "Docs", imageCount: 0, fileCount: 2, coverImageId: null },
    ]);
  });

  it("scopes everything to the user and sorts favorites first, then by name", async () => {
    mocks.folderFindMany.mockResolvedValue([]);
    mocks.itemGroupBy.mockResolvedValue([]);

    await getFolders("user-1");

    expect(mocks.folderFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1" },
        orderBy: [{ isFavorite: "desc" }, { name: "asc" }],
      }),
    );
    expect(mocks.itemGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: "user-1",
          folderId: { not: null },
          itemType: { name: "image", isSystem: true },
        },
      }),
    );
    expect(mocks.itemGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ itemType: { name: "file", isSystem: true } }),
      }),
    );
  });
});

describe("getSidebarFolders", () => {
  it("loads the user's folders favorites first with one item count each", async () => {
    mocks.folderFindMany.mockResolvedValue([{ ...folder, _count: { items: 3 } }]);

    await expect(getSidebarFolders("user-1")).resolves.toEqual([{ ...folder, itemCount: 3 }]);
    expect(mocks.folderFindMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      orderBy: [{ isFavorite: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        color: true,
        isFavorite: true,
        _count: { select: { items: true } },
      },
    });
    expect(mocks.itemGroupBy).not.toHaveBeenCalled();
  });
});

describe("getFolderDetail", () => {
  it("returns null without loading items when the folder isn't the user's", async () => {
    mocks.folderFindFirst.mockResolvedValue(null);

    await expect(getFolderDetail("user-2", "folder-1")).resolves.toBeNull();
    expect(mocks.folderFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "folder-1", userId: "user-2" } }),
    );
    expect(mocks.getItemsByType).not.toHaveBeenCalled();
    expect(mocks.getFileItems).not.toHaveBeenCalled();
  });

  it("loads the folder's images and files", async () => {
    const images = [{ id: "image-1" }];
    const files = [{ id: "file-1" }];
    mocks.folderFindFirst.mockResolvedValue(folder);
    mocks.getItemsByType.mockResolvedValue(images);
    mocks.getFileItems.mockResolvedValue(files);

    await expect(getFolderDetail("user-1", "folder-1")).resolves.toEqual({
      ...folder,
      images,
      files,
    });
    expect(mocks.getItemsByType).toHaveBeenCalledWith("user-1", "image", { folderId: "folder-1" });
    expect(mocks.getFileItems).toHaveBeenCalledWith("user-1", { folderId: "folder-1" });
  });
});

describe("getFolderOptions", () => {
  it("returns the user's folders, favorites first then by name", async () => {
    const options = [{ id: "folder-1", name: "Screenshots", color: "blue" }];
    mocks.folderFindMany.mockResolvedValue(options);

    await expect(getFolderOptions("user-1")).resolves.toEqual(options);
    expect(mocks.folderFindMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      orderBy: [{ isFavorite: "desc" }, { name: "asc" }],
      select: { id: true, name: true, color: true },
    });
  });
});

describe("isUserFolder", () => {
  it("checks the folder belongs to the user", async () => {
    mocks.folderCount.mockResolvedValue(1);

    await expect(isUserFolder("user-1", "folder-1")).resolves.toBe(true);
    expect(mocks.folderCount).toHaveBeenCalledWith({ where: { id: "folder-1", userId: "user-1" } });
  });

  it("is false for another user's or a missing folder", async () => {
    mocks.folderCount.mockResolvedValue(0);

    await expect(isUserFolder("user-2", "folder-1")).resolves.toBe(false);
  });
});

describe("hasFolders", () => {
  it("is true when the user has at least one folder", async () => {
    mocks.folderCount.mockResolvedValue(2);

    await expect(hasFolders("user-1")).resolves.toBe(true);
    expect(mocks.folderCount).toHaveBeenCalledWith({ where: { userId: "user-1" } });
  });

  it("is false when the user has none", async () => {
    mocks.folderCount.mockResolvedValue(0);

    await expect(hasFolders("user-1")).resolves.toBe(false);
  });
});

describe("isFolderNameTaken", () => {
  it("compares names case-insensitively within the user's folders", async () => {
    mocks.folderCount.mockResolvedValue(1);

    await expect(isFolderNameTaken("user-1", "screenshots")).resolves.toBe(true);
    expect(mocks.folderCount).toHaveBeenCalledWith({
      where: { userId: "user-1", name: { equals: "screenshots", mode: "insensitive" } },
    });
  });

  it("skips the folder being renamed", async () => {
    mocks.folderCount.mockResolvedValue(0);

    await expect(isFolderNameTaken("user-1", "Screenshots", "folder-1")).resolves.toBe(false);
    expect(mocks.folderCount).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        name: { equals: "Screenshots", mode: "insensitive" },
        id: { not: "folder-1" },
      },
    });
  });
});

describe("createFolder", () => {
  it("creates the folder for the user", async () => {
    mocks.folderCreate.mockResolvedValue(folder);

    await expect(createFolder("user-1", { name: "Screenshots", color: "blue" })).resolves.toEqual(
      folder,
    );
    expect(mocks.folderCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { name: "Screenshots", color: "blue", user: { connect: { id: "user-1" } } },
      }),
    );
  });
});

describe("updateFolder", () => {
  it("returns null when the folder isn't the user's", async () => {
    mocks.folderUpdateMany.mockResolvedValue({ count: 0 });

    await expect(
      updateFolder("user-2", "folder-1", { name: "Renamed", color: "red" }),
    ).resolves.toBeNull();
    expect(mocks.folderUpdateMany).toHaveBeenCalledWith({
      where: { id: "folder-1", userId: "user-2" },
      data: { name: "Renamed", color: "red" },
    });
    expect(mocks.folderFindFirst).not.toHaveBeenCalled();
  });

  it("returns the updated folder", async () => {
    const renamed = { ...folder, name: "Renamed", color: "red" };
    mocks.folderUpdateMany.mockResolvedValue({ count: 1 });
    mocks.folderFindFirst.mockResolvedValue(renamed);

    await expect(
      updateFolder("user-1", "folder-1", { name: "Renamed", color: "red" }),
    ).resolves.toEqual(renamed);
  });
});

describe("toggleFolderFavorite", () => {
  it("returns null when the folder isn't the user's", async () => {
    mocks.folderFindFirst.mockResolvedValue(null);

    await expect(toggleFolderFavorite("user-2", "folder-1")).resolves.toBeNull();
    expect(mocks.folderUpdate).not.toHaveBeenCalled();
  });

  it("flips the favorite flag", async () => {
    mocks.folderFindFirst.mockResolvedValue({ isFavorite: false });
    mocks.folderUpdate.mockResolvedValue({ ...folder, isFavorite: true });

    await expect(toggleFolderFavorite("user-1", "folder-1")).resolves.toEqual({
      ...folder,
      isFavorite: true,
    });
    expect(mocks.folderUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "folder-1" }, data: { isFavorite: true } }),
    );
  });
});

describe("deleteFolder", () => {
  it("deletes only the user's folder", async () => {
    mocks.folderDeleteMany.mockResolvedValue({ count: 1 });

    await expect(deleteFolder("user-1", "folder-1")).resolves.toBe(true);
    expect(mocks.folderDeleteMany).toHaveBeenCalledWith({
      where: { id: "folder-1", userId: "user-1" },
    });
  });

  it("returns false when nothing was deleted", async () => {
    mocks.folderDeleteMany.mockResolvedValue({ count: 0 });

    await expect(deleteFolder("user-2", "folder-1")).resolves.toBe(false);
  });
});

describe("deleteFolderWithItems", () => {
  it("returns null without deleting anything when the folder isn't the user's", async () => {
    mocks.folderFindFirst.mockResolvedValue(null);

    await expect(deleteFolderWithItems("user-2", "folder-1")).resolves.toBeNull();
    expect(mocks.folderFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "folder-1", userId: "user-2" } }),
    );
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("deletes the folder's items by id and the folder in one transaction", async () => {
    mocks.folderFindFirst.mockResolvedValue({
      items: [
        { id: "image-1", fileUrl: "users/user-1/a.png" },
        { id: "file-1", fileUrl: null },
      ],
    });
    mocks.itemDeleteMany.mockReturnValue("delete-items");
    mocks.folderDeleteMany.mockReturnValue("delete-folder");
    mocks.transaction.mockResolvedValue([{ count: 2 }, { count: 1 }]);

    await expect(deleteFolderWithItems("user-1", "folder-1")).resolves.toEqual({
      deletedItems: 2,
      fileKeys: ["users/user-1/a.png"],
    });
    expect(mocks.itemDeleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["image-1", "file-1"] }, userId: "user-1" },
    });
    expect(mocks.folderDeleteMany).toHaveBeenCalledWith({
      where: { id: "folder-1", userId: "user-1" },
    });
    expect(mocks.transaction).toHaveBeenCalledWith(["delete-items", "delete-folder"]);
  });

  it("deletes an empty folder", async () => {
    mocks.folderFindFirst.mockResolvedValue({ items: [] });
    mocks.transaction.mockResolvedValue([{ count: 0 }, { count: 1 }]);

    await expect(deleteFolderWithItems("user-1", "folder-1")).resolves.toEqual({
      deletedItems: 0,
      fileKeys: [],
    });
  });
});
