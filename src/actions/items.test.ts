import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  createItemQuery: vi.fn(),
  updateItemQuery: vi.fn(),
  moveItemsToFolderQuery: vi.fn(),
  deleteItemQuery: vi.fn(),
  toggleItemFavoriteQuery: vi.fn(),
  toggleItemPinQuery: vi.fn(),
  isFileKeyInUse: vi.fn(),
  getFileInfo: vi.fn(),
  deleteFilesQuietly: vi.fn(),
  isUserFolder: vi.fn(),
  areUserCollections: vi.fn(),
  itemCount: vi.fn(),
  getSubscriptionState: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
// Used by the free-tier limits in @/lib/billing/limits, which run for real
vi.mock("@/lib/prisma", () => ({ prisma: { item: { count: mocks.itemCount } } }));
vi.mock("@/lib/db/billing", () => ({ getSubscriptionState: mocks.getSubscriptionState }));
vi.mock("@/lib/db/items", () => ({
  createItem: mocks.createItemQuery,
  updateItem: mocks.updateItemQuery,
  moveItemsToFolder: mocks.moveItemsToFolderQuery,
  deleteItem: mocks.deleteItemQuery,
  toggleItemFavorite: mocks.toggleItemFavoriteQuery,
  toggleItemPin: mocks.toggleItemPinQuery,
  isFileKeyInUse: mocks.isFileKeyInUse,
}));
vi.mock("@/lib/db/folders", () => ({ isUserFolder: mocks.isUserFolder }));
vi.mock("@/lib/db/collections", () => ({ areUserCollections: mocks.areUserCollections }));
vi.mock("@/lib/r2", () => ({
  getFileInfo: mocks.getFileInfo,
  deleteFilesQuietly: mocks.deleteFilesQuietly,
}));

import {
  createItem,
  deleteItem,
  moveItemsToFolder,
  toggleItemFavorite,
  toggleItemPin,
  updateItem,
} from "./items";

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
  hasFile: false,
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
  folder: null,
};

const folderNotFound = "This folder no longer exists. Choose another one.";
const FOLDER_NOT_FOUND = {
  success: false,
  error: folderNotFound,
  fieldErrors: { folderId: folderNotFound },
};

const collectionNotFound = "One of these collections no longer exists. Choose again.";
const COLLECTION_NOT_FOUND = {
  success: false,
  error: collectionNotFound,
  fieldErrors: { collectionIds: collectionNotFound },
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
    const result = await createItem({ ...createInput, type: "video" });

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

    expect(mocks.createItemQuery).toHaveBeenCalledWith(
      "user-1",
      {
        type: "snippet",
        title: "useAuth Hook",
        description: null,
        content: "export function useAuth() {}",
        url: undefined,
        language: "typescript",
        fileKey: undefined,
        fileName: undefined,
        tags: ["auth", "react"],
      },
      undefined,
    );
  });

  it("doesn't look up a folder when none is chosen", async () => {
    mocks.createItemQuery.mockResolvedValue(updated);

    await createItem({ ...createInput, folderId: "" });

    expect(mocks.isUserFolder).not.toHaveBeenCalled();
    expect(mocks.createItemQuery.mock.calls[0][1].folderId).toBeNull();
  });

  it("adds the item to the user's collections, without duplicates", async () => {
    mocks.areUserCollections.mockResolvedValue(true);
    mocks.createItemQuery.mockResolvedValue(updated);

    const result = await createItem({ ...createInput, collectionIds: ["col-1", "col-2", "col-1"] });

    expect(result.success).toBe(true);
    expect(mocks.areUserCollections).toHaveBeenCalledWith("user-1", ["col-1", "col-2"]);
    expect(mocks.createItemQuery.mock.calls[0][1].collectionIds).toEqual(["col-1", "col-2"]);
  });

  it("rejects collections that aren't all the user's without creating", async () => {
    mocks.areUserCollections.mockResolvedValue(false);

    await expect(createItem({ ...createInput, collectionIds: ["col-9"] })).resolves.toEqual(
      COLLECTION_NOT_FOUND,
    );
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("doesn't check collections when none are sent", async () => {
    mocks.createItemQuery.mockResolvedValue(updated);

    await createItem(createInput);

    expect(mocks.areUserCollections).not.toHaveBeenCalled();
  });

  it("returns a collectionIds field error for too many or blank ids", async () => {
    const tooMany = Array.from({ length: 51 }, (_, index) => `col-${index}`);

    const many = await createItem({ ...createInput, collectionIds: tooMany });
    const blank = await createItem({ ...createInput, collectionIds: [" "] });

    expect(many.fieldErrors).toEqual({ collectionIds: "Add to up to 50 collections" });
    expect(blank.fieldErrors).toEqual({ collectionIds: "Choose a valid collection" });
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("ignores a file key sent with a text item", async () => {
    mocks.createItemQuery.mockResolvedValue(updated);

    await createItem({ ...createInput, fileKey: "users/user-1/a.pdf", fileName: "a.pdf" });

    expect(mocks.getFileInfo).not.toHaveBeenCalled();
    expect(mocks.createItemQuery.mock.calls[0][2]).toBeUndefined();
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

describe("createItem with Pro gating on", () => {
  const snippetInput = { ...input, type: "snippet" };
  const fileInput = {
    type: "file",
    title: "Report",
    tags: [],
    fileKey: "users/user-1/0b6e1c2a-1d2e-4f5a-9b8c-7d6e5f4a3b2c.pdf",
    fileName: "Q3 report.pdf",
  };
  const freeState = { subscriptionStatus: "NONE", currentPeriodEnd: null, cancelAtPeriodEnd: false };
  const proState = {
    subscriptionStatus: "ACTIVE",
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    cancelAtPeriodEnd: false,
  };

  beforeEach(() => {
    vi.stubEnv("PRO_GATING_ENABLED", "true");
    mocks.getSubscriptionState.mockResolvedValue(freeState);
    mocks.itemCount.mockResolvedValue(10);
    mocks.createItemQuery.mockResolvedValue(updated);
    mocks.isFileKeyInUse.mockResolvedValue(false);
    mocks.getFileInfo.mockResolvedValue({ size: 2048, contentType: "application/pdf" });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("creates an item for a free user under the limit, counting only their items", async () => {
    mocks.itemCount.mockResolvedValue(49);

    const result = await createItem(snippetInput);

    expect(result.success).toBe(true);
    expect(mocks.itemCount).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(mocks.getSubscriptionState).toHaveBeenCalledWith("user-1");
  });

  it("blocks a free user at 50 items", async () => {
    mocks.itemCount.mockResolvedValue(50);

    await expect(createItem(snippetInput)).resolves.toEqual({
      success: false,
      error:
        "You've reached the free plan's limit of 50 items. Upgrade to Pro for unlimited items.",
      upgradeRequired: true,
    });
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it.each(["file", "image"])("blocks a free user from creating a %s before checking the upload", async (type) => {
    const result = await createItem({ ...fileInput, type });

    expect(result).toEqual({
      success: false,
      error: "File and image uploads are a Pro feature. Upgrade to Pro to upload files.",
      upgradeRequired: true,
    });
    expect(mocks.getFileInfo).not.toHaveBeenCalled();
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("lets a Pro user past the item limit and create files", async () => {
    mocks.getSubscriptionState.mockResolvedValue(proState);
    mocks.itemCount.mockResolvedValue(500);

    await expect(createItem(snippetInput)).resolves.toMatchObject({ success: true });
    await expect(createItem(fileInput)).resolves.toMatchObject({ success: true });
    expect(mocks.itemCount).not.toHaveBeenCalled();
  });

  it("blocks a user whose Pro ended after a scheduled cancellation", async () => {
    mocks.getSubscriptionState.mockResolvedValue({
      ...proState,
      cancelAtPeriodEnd: true,
      currentPeriodEnd: new Date(Date.now() - 1000),
    });

    await expect(createItem(fileInput)).resolves.toMatchObject({ upgradeRequired: true });
  });

  it("allows everything when gating is off", async () => {
    vi.stubEnv("PRO_GATING_ENABLED", "false");
    mocks.itemCount.mockResolvedValue(500);

    await expect(createItem(snippetInput)).resolves.toMatchObject({ success: true });
    await expect(createItem(fileInput)).resolves.toMatchObject({ success: true });
    expect(mocks.getSubscriptionState).not.toHaveBeenCalled();
    expect(mocks.itemCount).not.toHaveBeenCalled();
  });

  it("returns a generic error when the limit check fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getSubscriptionState.mockRejectedValue(new Error("db down"));

    await expect(createItem(snippetInput)).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });
});

describe("createItem for a file without an upload", () => {
  it("returns the error on the file field", async () => {
    await expect(createItem({ type: "file", title: "Report", tags: [] })).resolves.toEqual({
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: { file: "Choose a file to upload" },
    });
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });
});

describe("createItem with an uploaded file", () => {
  const fileInput = {
    type: "file",
    title: "Report",
    tags: [],
    fileKey: "users/user-1/0b6e1c2a-1d2e-4f5a-9b8c-7d6e5f4a3b2c.pdf",
    fileName: "Q3 report.pdf",
  };
  const stored = { size: 2048, contentType: "application/pdf" };
  const uploadAgain = "The upload couldn't be found. Please upload the file again.";

  beforeEach(() => {
    mocks.isFileKeyInUse.mockResolvedValue(false);
    mocks.getFileInfo.mockResolvedValue(stored);
    mocks.createItemQuery.mockResolvedValue(updated);
  });

  it("saves the item with the size R2 actually stored", async () => {
    const result = await createItem(fileInput);

    expect(result.success).toBe(true);
    expect(mocks.getFileInfo).toHaveBeenCalledWith(fileInput.fileKey);
    expect(mocks.createItemQuery).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({ type: "file", title: "Report" }),
      { key: fileInput.fileKey, name: "Q3 report.pdf", size: 2048 },
    );
    expect(mocks.deleteFilesQuietly).not.toHaveBeenCalled();
  });

  it("saves the item into one of the user's folders", async () => {
    mocks.isUserFolder.mockResolvedValue(true);

    const result = await createItem({ ...fileInput, folderId: " folder-1 " });

    expect(result.success).toBe(true);
    expect(mocks.isUserFolder).toHaveBeenCalledWith("user-1", "folder-1");
    expect(mocks.createItemQuery).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({ folderId: "folder-1" }),
      expect.objectContaining({ key: fileInput.fileKey }),
    );
  });

  it("rejects a folder that isn't the user's and deletes the uploaded file", async () => {
    mocks.isUserFolder.mockResolvedValue(false);

    await expect(createItem({ ...fileInput, folderId: "folder-2" })).resolves.toEqual(
      FOLDER_NOT_FOUND,
    );
    expect(mocks.deleteFilesQuietly).toHaveBeenCalledWith([fileInput.fileKey]);
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("rejects collections that aren't the user's and deletes the uploaded file", async () => {
    mocks.areUserCollections.mockResolvedValue(false);

    await expect(createItem({ ...fileInput, collectionIds: ["col-9"] })).resolves.toEqual(
      COLLECTION_NOT_FOUND,
    );
    expect(mocks.deleteFilesQuietly).toHaveBeenCalledWith([fileInput.fileKey]);
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("deletes the uploaded file when the folder check fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.isUserFolder.mockRejectedValue(new Error("db down"));

    const result = await createItem({ ...fileInput, folderId: "folder-1" });

    expect(result).toEqual({ success: false, error: "Something went wrong. Please try again." });
    expect(mocks.deleteFilesQuietly).toHaveBeenCalledWith([fileInput.fileKey]);
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("rejects a key outside the user's folder without deleting it", async () => {
    const result = await createItem({ ...fileInput, fileKey: "users/user-2/abc.pdf" });

    expect(result).toEqual({ success: false, error: uploadAgain, fieldErrors: { file: uploadAgain } });
    expect(mocks.getFileInfo).not.toHaveBeenCalled();
    expect(mocks.deleteFilesQuietly).not.toHaveBeenCalled();
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("rejects a key whose extension doesn't match the file name", async () => {
    const result = await createItem({ ...fileInput, fileName: "report.txt" });

    expect(result.error).toBe(uploadAgain);
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("rejects a key another item already uses without deleting it", async () => {
    mocks.isFileKeyInUse.mockResolvedValue(true);

    const result = await createItem(fileInput);

    expect(result.error).toBe(uploadAgain);
    expect(mocks.deleteFilesQuietly).not.toHaveBeenCalled();
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("rejects a key with nothing uploaded to it", async () => {
    mocks.getFileInfo.mockResolvedValue(null);

    await expect(createItem(fileInput)).resolves.toMatchObject({ success: false, error: uploadAgain });
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("deletes a stored file that breaks the upload rules", async () => {
    mocks.getFileInfo.mockResolvedValue({ size: 11 * 1024 * 1024, contentType: "application/pdf" });

    const result = await createItem(fileInput);

    expect(result).toMatchObject({
      success: false,
      fieldErrors: { file: "The file is too large. The limit is 10 MB." },
    });
    expect(mocks.deleteFilesQuietly).toHaveBeenCalledWith([fileInput.fileKey]);
    expect(mocks.createItemQuery).not.toHaveBeenCalled();
  });

  it("deletes a stored file whose type doesn't match", async () => {
    mocks.getFileInfo.mockResolvedValue({ size: 2048, contentType: "text/html" });

    const result = await createItem(fileInput);

    expect(result.fieldErrors?.file).toBe("The file's type doesn't match its extension.");
    expect(mocks.deleteFilesQuietly).toHaveBeenCalledWith([fileInput.fileKey]);
  });

  it("deletes the file when the item can't be saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.createItemQuery.mockRejectedValue(new Error("db down"));

    await expect(createItem(fileInput)).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
    expect(mocks.deleteFilesQuietly).toHaveBeenCalledWith([fileInput.fileKey]);
  });

  it("deletes the file when the item type is missing", async () => {
    mocks.createItemQuery.mockResolvedValue(null);

    await createItem(fileInput);

    expect(mocks.deleteFilesQuietly).toHaveBeenCalledWith([fileInput.fileKey]);
  });

  it("returns a generic error when R2 can't be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getFileInfo.mockRejectedValue(new Error("network"));

    await expect(createItem(fileInput)).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
    expect(mocks.deleteFilesQuietly).not.toHaveBeenCalled();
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

  it("moves the item into one of the user's folders", async () => {
    mocks.isUserFolder.mockResolvedValue(true);
    mocks.updateItemQuery.mockResolvedValue(updated);

    const result = await updateItem("item-1", { ...input, folderId: "folder-1" });

    expect(result.success).toBe(true);
    expect(mocks.isUserFolder).toHaveBeenCalledWith("user-1", "folder-1");
    expect(mocks.updateItemQuery).toHaveBeenCalledWith(
      "user-1",
      "item-1",
      expect.objectContaining({ folderId: "folder-1" }),
    );
  });

  it("rejects a folder that isn't the user's without updating", async () => {
    mocks.isUserFolder.mockResolvedValue(false);

    await expect(updateItem("item-1", { ...input, folderId: "folder-2" })).resolves.toEqual(
      FOLDER_NOT_FOUND,
    );
    expect(mocks.updateItemQuery).not.toHaveBeenCalled();
  });

  it("takes the item out of its folder for an empty folder id", async () => {
    mocks.updateItemQuery.mockResolvedValue(updated);

    await updateItem("item-1", { ...input, folderId: "" });

    expect(mocks.isUserFolder).not.toHaveBeenCalled();
    expect(mocks.updateItemQuery.mock.calls[0][2].folderId).toBeNull();
  });

  it("leaves the folder alone when no folder id is sent", async () => {
    mocks.updateItemQuery.mockResolvedValue(updated);

    await updateItem("item-1", input);

    expect(mocks.isUserFolder).not.toHaveBeenCalled();
    expect(mocks.updateItemQuery.mock.calls[0][2].folderId).toBeUndefined();
  });

  it("replaces the item's collections with the user's chosen ones", async () => {
    mocks.areUserCollections.mockResolvedValue(true);
    mocks.updateItemQuery.mockResolvedValue(updated);

    await updateItem("item-1", { ...input, collectionIds: ["col-1"] });

    expect(mocks.areUserCollections).toHaveBeenCalledWith("user-1", ["col-1"]);
    expect(mocks.updateItemQuery.mock.calls[0][2].collectionIds).toEqual(["col-1"]);
  });

  it("rejects collections that aren't all the user's without updating", async () => {
    mocks.areUserCollections.mockResolvedValue(false);

    await expect(updateItem("item-1", { ...input, collectionIds: ["col-9"] })).resolves.toEqual(
      COLLECTION_NOT_FOUND,
    );
    expect(mocks.updateItemQuery).not.toHaveBeenCalled();
  });

  it("passes an empty list through to remove the item from all collections", async () => {
    mocks.areUserCollections.mockResolvedValue(true);
    mocks.updateItemQuery.mockResolvedValue(updated);

    await updateItem("item-1", { ...input, collectionIds: [] });

    expect(mocks.updateItemQuery.mock.calls[0][2].collectionIds).toEqual([]);
  });

  it("leaves the collections alone when no collection ids are sent", async () => {
    mocks.updateItemQuery.mockResolvedValue(updated);

    await updateItem("item-1", input);

    expect(mocks.areUserCollections).not.toHaveBeenCalled();
    expect(mocks.updateItemQuery.mock.calls[0][2].collectionIds).toBeUndefined();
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

describe("moveItemsToFolder", () => {
  it("rejects invalid input without touching the database", async () => {
    await expect(moveItemsToFolder([], "folder-1")).resolves.toEqual({
      success: false,
      error: "Select at least one item",
    });
    await expect(moveItemsToFolder("item-1", "folder-1")).resolves.toMatchObject({
      success: false,
    });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.moveItemsToFolderQuery).not.toHaveBeenCalled();
  });

  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(moveItemsToFolder(["item-1"], "folder-1")).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.moveItemsToFolderQuery).not.toHaveBeenCalled();
  });

  it("rejects a folder that isn't the user's without moving anything", async () => {
    mocks.isUserFolder.mockResolvedValue(false);

    await expect(moveItemsToFolder(["item-1"], "folder-2")).resolves.toEqual({
      success: false,
      error: folderNotFound,
    });
    expect(mocks.isUserFolder).toHaveBeenCalledWith("user-1", "folder-2");
    expect(mocks.moveItemsToFolderQuery).not.toHaveBeenCalled();
  });

  it("moves the items into one of the user's folders", async () => {
    mocks.isUserFolder.mockResolvedValue(true);
    mocks.moveItemsToFolderQuery.mockResolvedValue(2);

    await expect(moveItemsToFolder(["a", "b", "a"], "folder-1")).resolves.toEqual({
      success: true,
      data: { moved: 2 },
    });
    expect(mocks.moveItemsToFolderQuery).toHaveBeenCalledWith("user-1", ["a", "b"], "folder-1");
  });

  it("takes items out of their folders without a folder lookup", async () => {
    mocks.moveItemsToFolderQuery.mockResolvedValue(1);

    const result = await moveItemsToFolder(["a"], null);

    expect(result).toEqual({ success: true, data: { moved: 1 } });
    expect(mocks.isUserFolder).not.toHaveBeenCalled();
    expect(mocks.moveItemsToFolderQuery).toHaveBeenCalledWith("user-1", ["a"], null);
  });

  it("returns an error when none of the items could be moved", async () => {
    mocks.moveItemsToFolderQuery.mockResolvedValue(0);

    await expect(moveItemsToFolder(["a"], null)).resolves.toEqual({
      success: false,
      error: "These items no longer exist.",
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.moveItemsToFolderQuery.mockRejectedValue(new Error("db down"));

    await expect(moveItemsToFolder(["a"], null)).resolves.toEqual({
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
    mocks.deleteItemQuery.mockResolvedValue({ fileKey: null });

    const result = await deleteItem("item-1");

    expect(mocks.deleteItemQuery).toHaveBeenCalledWith("user-1", "item-1");
    expect(result).toEqual({ success: true, data: { id: "item-1" } });
    expect(mocks.deleteFilesQuietly).not.toHaveBeenCalled();
  });

  it("deletes the item's file from R2", async () => {
    mocks.deleteItemQuery.mockResolvedValue({ fileKey: "users/user-1/abc.pdf" });

    await expect(deleteItem("item-1")).resolves.toEqual({ success: true, data: { id: "item-1" } });
    expect(mocks.deleteFilesQuietly).toHaveBeenCalledWith(["users/user-1/abc.pdf"]);
  });

  it("returns not found when the item doesn't exist or isn't the user's", async () => {
    mocks.deleteItemQuery.mockResolvedValue(null);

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

describe("toggleItemFavorite", () => {
  it("returns an error when signed out without touching the database", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(toggleItemFavorite("item-1")).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.toggleItemFavoriteQuery).not.toHaveBeenCalled();
  });

  it("rejects a missing or non-string item id", async () => {
    for (const itemId of ["", 42, null]) {
      const result = await toggleItemFavorite(itemId as unknown as string);
      expect(result).toEqual({ success: false, error: "Item not found." });
    }
    expect(mocks.toggleItemFavoriteQuery).not.toHaveBeenCalled();
  });

  it("toggles the session user's item and returns the stored value", async () => {
    mocks.toggleItemFavoriteQuery.mockResolvedValue({ isFavorite: true });

    await expect(toggleItemFavorite("item-1")).resolves.toEqual({
      success: true,
      data: { isFavorite: true },
    });
    expect(mocks.toggleItemFavoriteQuery).toHaveBeenCalledWith("user-1", "item-1");
  });

  it("returns false when the item is unfavorited", async () => {
    mocks.toggleItemFavoriteQuery.mockResolvedValue({ isFavorite: false });

    await expect(toggleItemFavorite("item-1")).resolves.toEqual({
      success: true,
      data: { isFavorite: false },
    });
  });

  it("returns not found when the item doesn't exist or isn't the user's", async () => {
    mocks.toggleItemFavoriteQuery.mockResolvedValue(null);

    await expect(toggleItemFavorite("item-9")).resolves.toEqual({
      success: false,
      error: "Item not found.",
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.toggleItemFavoriteQuery.mockRejectedValue(new Error("db down"));

    await expect(toggleItemFavorite("item-1")).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});

describe("toggleItemPin", () => {
  it("returns an error when signed out without touching the database", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(toggleItemPin("item-1")).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.toggleItemPinQuery).not.toHaveBeenCalled();
  });

  it("rejects a missing or non-string item id", async () => {
    for (const itemId of ["", 42, null]) {
      const result = await toggleItemPin(itemId as unknown as string);
      expect(result).toEqual({ success: false, error: "Item not found." });
    }
    expect(mocks.toggleItemPinQuery).not.toHaveBeenCalled();
  });

  it("toggles the session user's item and returns the stored value", async () => {
    mocks.toggleItemPinQuery.mockResolvedValue({ isPinned: true });

    await expect(toggleItemPin("item-1")).resolves.toEqual({
      success: true,
      data: { isPinned: true },
    });
    expect(mocks.toggleItemPinQuery).toHaveBeenCalledWith("user-1", "item-1");
  });

  it("returns false when the item is unpinned", async () => {
    mocks.toggleItemPinQuery.mockResolvedValue({ isPinned: false });

    await expect(toggleItemPin("item-1")).resolves.toEqual({
      success: true,
      data: { isPinned: false },
    });
  });

  it("returns not found when the item doesn't exist or isn't the user's", async () => {
    mocks.toggleItemPinQuery.mockResolvedValue(null);

    await expect(toggleItemPin("item-9")).resolves.toEqual({
      success: false,
      error: "Item not found.",
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.toggleItemPinQuery.mockRejectedValue(new Error("db down"));

    await expect(toggleItemPin("item-1")).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});
