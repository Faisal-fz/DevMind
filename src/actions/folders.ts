"use server";

import { auth } from "@/auth";
import {
  createFolder as createFolderQuery,
  deleteFolder as deleteFolderQuery,
  deleteFolderWithItems,
  getFolderOptions as getFolderOptionsQuery,
  isFolderNameTaken,
  toggleFolderFavorite as toggleFolderFavoriteQuery,
  updateFolder as updateFolderQuery,
} from "@/lib/db/folders";
import { deleteFilesQuietly } from "@/lib/r2";
import { folderSchema, type FolderData } from "@/lib/validations/folders";
import type {
  DeleteFolderResult,
  FolderField,
  FolderOptionsResult,
  FolderResult,
} from "@/types/folders";

const GENERIC_ERROR = "Something went wrong. Please try again.";
const SIGNED_OUT_ERROR = "Your session has expired. Please sign in again.";
const NOT_FOUND_ERROR = "Folder not found.";
const INVALID_ERROR = "Please fix the highlighted fields.";
const DUPLICATE_NAME_ERROR = "A folder with this name already exists";

const FOLDER_FIELDS: readonly PropertyKey[] = ["name", "color"];

// Server actions can be called with anything, so don't trust the id's type
function isValidFolderId(folderId: unknown): folderId is string {
  return typeof folderId === "string" && folderId.length > 0;
}

function isFolderField(field: PropertyKey | undefined): field is FolderField {
  return field !== undefined && FOLDER_FIELDS.includes(field);
}

type ParsedFolder = { data: FolderData; error?: never } | { data?: never; error: FolderResult };

function parseFolder(input: unknown): ParsedFolder {
  const parsed = folderSchema.safeParse(input);
  if (parsed.success) return { data: parsed.data };

  const fieldErrors: FolderResult["fieldErrors"] = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (isFolderField(field) && !fieldErrors[field]) fieldErrors[field] = issue.message;
  }
  return { error: { success: false, error: INVALID_ERROR, fieldErrors } };
}

const DUPLICATE_RESULT: FolderResult = {
  success: false,
  error: `${DUPLICATE_NAME_ERROR}.`,
  fieldErrors: { name: DUPLICATE_NAME_ERROR },
};

async function getUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

// The user's folders for the folder picker in the new item dialog and the drawer
export async function getFolderOptions(): Promise<FolderOptionsResult> {
  const userId = await getUserId();
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  try {
    return { success: true, data: await getFolderOptionsQuery(userId) };
  } catch (error) {
    console.error("Load folder options failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

export async function createFolder(input: unknown): Promise<FolderResult> {
  const { data, error } = parseFolder(input);
  if (error) return error;

  const userId = await getUserId();
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  try {
    if (await isFolderNameTaken(userId, data.name)) return DUPLICATE_RESULT;
    const folder = await createFolderQuery(userId, data);
    return { success: true, data: folder };
  } catch (error) {
    console.error("Create folder failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

// Renames and/or recolors a folder
export async function updateFolder(folderId: string, input: unknown): Promise<FolderResult> {
  const { data, error } = parseFolder(input);
  if (error) return error;

  const userId = await getUserId();
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  if (!isValidFolderId(folderId)) return { success: false, error: NOT_FOUND_ERROR };

  try {
    if (await isFolderNameTaken(userId, data.name, folderId)) return DUPLICATE_RESULT;
    const folder = await updateFolderQuery(userId, folderId, data);
    if (!folder) return { success: false, error: NOT_FOUND_ERROR };
    return { success: true, data: folder };
  } catch (error) {
    console.error("Update folder failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

export async function toggleFolderFavorite(folderId: string): Promise<FolderResult> {
  const userId = await getUserId();
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  if (!isValidFolderId(folderId)) return { success: false, error: NOT_FOUND_ERROR };

  try {
    const folder = await toggleFolderFavoriteQuery(userId, folderId);
    if (!folder) return { success: false, error: NOT_FOUND_ERROR };
    return { success: true, data: folder };
  } catch (error) {
    console.error("Toggle folder favorite failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

interface DeleteFolderOptions {
  // Also delete the folder's items and their stored files; otherwise they become unfiled
  deleteItems?: boolean;
}

export async function deleteFolder(
  folderId: string,
  options?: DeleteFolderOptions,
): Promise<DeleteFolderResult> {
  const userId = await getUserId();
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  if (!isValidFolderId(folderId)) return { success: false, error: NOT_FOUND_ERROR };

  try {
    // Server actions can be called with anything, so only an explicit true deletes items
    if (options?.deleteItems === true) {
      const deleted = await deleteFolderWithItems(userId, folderId);
      if (!deleted) return { success: false, error: NOT_FOUND_ERROR };
      // After the transaction, so a failed delete never removes files of items that still exist
      await deleteFilesQuietly(deleted.fileKeys);
      return { success: true, data: { id: folderId, deletedItems: deleted.deletedItems } };
    }

    const deleted = await deleteFolderQuery(userId, folderId);
    if (!deleted) return { success: false, error: NOT_FOUND_ERROR };
    return { success: true, data: { id: folderId, deletedItems: 0 } };
  } catch (error) {
    console.error("Delete folder failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}
