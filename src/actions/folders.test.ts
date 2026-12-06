import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  createFolderQuery: vi.fn(),
  updateFolderQuery: vi.fn(),
  toggleFolderFavoriteQuery: vi.fn(),
  deleteFolderQuery: vi.fn(),
  isFolderNameTaken: vi.fn(),
  deleteFolderWithItems: vi.fn(),
  getFolderOptionsQuery: vi.fn(),
  deleteFilesQuietly: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db/folders", () => ({
  createFolder: mocks.createFolderQuery,
  updateFolder: mocks.updateFolderQuery,
  toggleFolderFavorite: mocks.toggleFolderFavoriteQuery,
  deleteFolder: mocks.deleteFolderQuery,
  isFolderNameTaken: mocks.isFolderNameTaken,
  deleteFolderWithItems: mocks.deleteFolderWithItems,
  getFolderOptions: mocks.getFolderOptionsQuery,
}));
vi.mock("@/lib/r2", () => ({ deleteFilesQuietly: mocks.deleteFilesQuietly }));

import {
  createFolder,
  deleteFolder,
  getFolderOptions,
  toggleFolderFavorite,
  updateFolder,
} from "./folders";

const folder = { id: "folder-1", name: "Screenshots", color: "blue", isFavorite: false };
const input = { name: "  Screenshots ", color: "blue" };

const DUPLICATE = {
  success: false,
  error: "A folder with this name already exists.",
  fieldErrors: { name: "A folder with this name already exists" },
};

beforeEach(() => {
  mocks.auth.mockResolvedValue({ user: { id: "user-1" } });
  mocks.isFolderNameTaken.mockResolvedValue(false);
});

describe("getFolderOptions", () => {
  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(getFolderOptions()).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.getFolderOptionsQuery).not.toHaveBeenCalled();
  });

  it("returns the session user's folders", async () => {
    const options = [{ id: "folder-1", name: "Screenshots", color: "blue" }];
    mocks.getFolderOptionsQuery.mockResolvedValue(options);

    await expect(getFolderOptions()).resolves.toEqual({ success: true, data: options });
    expect(mocks.getFolderOptionsQuery).toHaveBeenCalledWith("user-1");
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getFolderOptionsQuery.mockRejectedValue(new Error("db down"));

    await expect(getFolderOptions()).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});

describe("createFolder", () => {
  it("returns field errors for invalid input without touching the database", async () => {
    const result = await createFolder({ name: " ", color: "teal" });

    expect(result).toEqual({
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: { name: "Name is required", color: "Choose a color" },
    });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.createFolderQuery).not.toHaveBeenCalled();
  });

  it("rejects a payload that isn't an object", async () => {
    const result = await createFolder(null);

    expect(result.success).toBe(false);
    expect(mocks.createFolderQuery).not.toHaveBeenCalled();
  });

  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(createFolder(input)).resolves.toEqual({
      success: false,
      error: "Your session has expired. Please sign in again.",
    });
    expect(mocks.createFolderQuery).not.toHaveBeenCalled();
  });

  it("rejects a name the user already has, ignoring case", async () => {
    mocks.isFolderNameTaken.mockResolvedValue(true);

    await expect(createFolder(input)).resolves.toEqual(DUPLICATE);
    expect(mocks.isFolderNameTaken).toHaveBeenCalledWith("user-1", "Screenshots");
    expect(mocks.createFolderQuery).not.toHaveBeenCalled();
  });

  it("creates the folder with the trimmed name", async () => {
    mocks.createFolderQuery.mockResolvedValue(folder);

    await expect(createFolder(input)).resolves.toEqual({ success: true, data: folder });
    expect(mocks.createFolderQuery).toHaveBeenCalledWith("user-1", {
      name: "Screenshots",
      color: "blue",
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.createFolderQuery.mockRejectedValue(new Error("db down"));

    await expect(createFolder(input)).resolves.toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});

describe("updateFolder", () => {
  it("returns field errors for invalid input", async () => {
    const result = await updateFolder("folder-1", { name: "a".repeat(51), color: "blue" });

    expect(result.fieldErrors).toEqual({ name: "Name must be 50 characters or less" });
    expect(mocks.updateFolderQuery).not.toHaveBeenCalled();
  });

  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    const result = await updateFolder("folder-1", input);

    expect(result.error).toBe("Your session has expired. Please sign in again.");
    expect(mocks.updateFolderQuery).not.toHaveBeenCalled();
  });

  it("rejects an invalid folder id", async () => {
    await expect(updateFolder(42 as unknown as string, input)).resolves.toEqual({
      success: false,
      error: "Folder not found.",
    });
    expect(mocks.updateFolderQuery).not.toHaveBeenCalled();
  });

  it("checks for duplicates while skipping the folder itself", async () => {
    mocks.isFolderNameTaken.mockResolvedValue(true);

    await expect(updateFolder("folder-1", input)).resolves.toEqual(DUPLICATE);
    expect(mocks.isFolderNameTaken).toHaveBeenCalledWith("user-1", "Screenshots", "folder-1");
    expect(mocks.updateFolderQuery).not.toHaveBeenCalled();
  });

  it("returns not found when the folder isn't the user's", async () => {
    mocks.updateFolderQuery.mockResolvedValue(null);

    await expect(updateFolder("folder-1", input)).resolves.toEqual({
      success: false,
      error: "Folder not found.",
    });
  });

  it("returns the updated folder", async () => {
    const renamed = { ...folder, name: "Renamed", color: "red" };
    mocks.updateFolderQuery.mockResolvedValue(renamed);

    await expect(updateFolder("folder-1", { name: "Renamed", color: "red" })).resolves.toEqual({
      success: true,
      data: renamed,
    });
    expect(mocks.updateFolderQuery).toHaveBeenCalledWith("user-1", "folder-1", {
      name: "Renamed",
      color: "red",
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.updateFolderQuery.mockRejectedValue(new Error("db down"));

    const result = await updateFolder("folder-1", input);

    expect(result).toEqual({ success: false, error: "Something went wrong. Please try again." });
  });
});

describe("toggleFolderFavorite", () => {
  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    const result = await toggleFolderFavorite("folder-1");

    expect(result.success).toBe(false);
    expect(mocks.toggleFolderFavoriteQuery).not.toHaveBeenCalled();
  });

  it("rejects an empty folder id", async () => {
    await expect(toggleFolderFavorite("")).resolves.toEqual({
      success: false,
      error: "Folder not found.",
    });
  });

  it("returns not found when the folder isn't the user's", async () => {
    mocks.toggleFolderFavoriteQuery.mockResolvedValue(null);

    const result = await toggleFolderFavorite("folder-1");

    expect(result).toEqual({ success: false, error: "Folder not found." });
  });

  it("returns the folder with its new favorite state", async () => {
    mocks.toggleFolderFavoriteQuery.mockResolvedValue({ ...folder, isFavorite: true });

    await expect(toggleFolderFavorite("folder-1")).resolves.toEqual({
      success: true,
      data: { ...folder, isFavorite: true },
    });
    expect(mocks.toggleFolderFavoriteQuery).toHaveBeenCalledWith("user-1", "folder-1");
  });
});

describe("deleteFolder", () => {
  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    const result = await deleteFolder("folder-1");

    expect(result.error).toBe("Your session has expired. Please sign in again.");
    expect(mocks.deleteFolderQuery).not.toHaveBeenCalled();
  });

  it("returns not found when nothing was deleted", async () => {
    mocks.deleteFolderQuery.mockResolvedValue(false);

    await expect(deleteFolder("folder-1")).resolves.toEqual({
      success: false,
      error: "Folder not found.",
    });
  });

  it("deletes the user's folder", async () => {
    mocks.deleteFolderQuery.mockResolvedValue(true);

    await expect(deleteFolder("folder-1")).resolves.toEqual({
      success: true,
      data: { id: "folder-1", deletedItems: 0 },
    });
    expect(mocks.deleteFolderQuery).toHaveBeenCalledWith("user-1", "folder-1");
    expect(mocks.deleteFolderWithItems).not.toHaveBeenCalled();
    expect(mocks.deleteFilesQuietly).not.toHaveBeenCalled();
  });

  it("deletes the folder with its items and their files when asked", async () => {
    mocks.deleteFolderWithItems.mockResolvedValue({ deletedItems: 2, fileKeys: ["a.png", "b.pdf"] });

    await expect(deleteFolder("folder-1", { deleteItems: true })).resolves.toEqual({
      success: true,
      data: { id: "folder-1", deletedItems: 2 },
    });
    expect(mocks.deleteFolderWithItems).toHaveBeenCalledWith("user-1", "folder-1");
    expect(mocks.deleteFilesQuietly).toHaveBeenCalledWith(["a.png", "b.pdf"]);
    expect(mocks.deleteFolderQuery).not.toHaveBeenCalled();
  });

  it("keeps the items unless deleteItems is exactly true", async () => {
    mocks.deleteFolderQuery.mockResolvedValue(true);

    await deleteFolder("folder-1", { deleteItems: "yes" } as unknown as { deleteItems: boolean });

    expect(mocks.deleteFolderWithItems).not.toHaveBeenCalled();
    expect(mocks.deleteFolderQuery).toHaveBeenCalledWith("user-1", "folder-1");
  });

  it("returns not found without deleting files when the folder isn't the user's", async () => {
    mocks.deleteFolderWithItems.mockResolvedValue(null);

    await expect(deleteFolder("folder-1", { deleteItems: true })).resolves.toEqual({
      success: false,
      error: "Folder not found.",
    });
    expect(mocks.deleteFilesQuietly).not.toHaveBeenCalled();
  });

  it("doesn't delete files when the transaction fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.deleteFolderWithItems.mockRejectedValue(new Error("db down"));

    const result = await deleteFolder("folder-1", { deleteItems: true });

    expect(result).toEqual({ success: false, error: "Something went wrong. Please try again." });
    expect(mocks.deleteFilesQuietly).not.toHaveBeenCalled();
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.deleteFolderQuery.mockRejectedValue(new Error("db down"));

    const result = await deleteFolder("folder-1");

    expect(result).toEqual({ success: false, error: "Something went wrong. Please try again." });
  });
});
