"use server";

import { auth } from "@/auth";
import {
  createItem as createItemQuery,
  deleteItem as deleteItemQuery,
  isFileKeyInUse,
  moveItemsToFolder as moveItemsToFolderQuery,
  toggleItemFavorite as toggleItemFavoriteQuery,
  toggleItemPin as toggleItemPinQuery,
  updateItem as updateItemQuery,
  type ItemDetail,
  type ItemFileData,
} from "@/lib/db/items";
import { isUserFolder } from "@/lib/db/folders";
import { areUserCollections } from "@/lib/db/collections";
import { canCreateItem, canUploadFiles } from "@/lib/billing/limits";
import { UPGRADE_MESSAGES } from "@/lib/constants/billing";
import { GENERIC_ERROR, SIGNED_OUT_ERROR } from "@/lib/constants/errors";
import { deleteFilesQuietly, getFileInfo } from "@/lib/r2";
import {
  getFileExtension,
  isUploadItemType,
  isUserFileKey,
  validateUpload,
  type UploadItemType,
} from "@/lib/uploads";
import { createItemSchema, moveItemsSchema, updateItemSchema } from "@/lib/validations/items";
import type {
  CreateItemField,
  CreateItemResult,
  DeleteItemResult,
  ItemDetailData,
  MoveItemsResult,
  TogglePinResult,
  UpdateItemField,
  UpdateItemResult,
} from "@/types/items";
import type { ToggleFavoriteResult } from "@/types/favorites";

const NOT_FOUND_ERROR = "Item not found.";
const INVALID_ERROR = "Please fix the highlighted fields.";
const UPLOAD_AGAIN_ERROR = "The upload couldn't be found. Please upload the file again.";
const FOLDER_NOT_FOUND_ERROR = "This folder no longer exists. Choose another one.";
const MOVE_NOT_FOUND_ERROR = "These items no longer exist.";

const FOLDER_NOT_FOUND_RESULT = {
  success: false,
  error: FOLDER_NOT_FOUND_ERROR,
  fieldErrors: { folderId: FOLDER_NOT_FOUND_ERROR },
} satisfies UpdateItemResult & CreateItemResult;

const COLLECTION_NOT_FOUND_ERROR = "One of these collections no longer exists. Choose again.";

const COLLECTION_NOT_FOUND_RESULT = {
  success: false,
  error: COLLECTION_NOT_FOUND_ERROR,
  fieldErrors: { collectionIds: COLLECTION_NOT_FOUND_ERROR },
} satisfies UpdateItemResult & CreateItemResult;

const UPDATE_ITEM_FIELDS: readonly PropertyKey[] = [
  "title",
  "description",
  "content",
  "url",
  "language",
  "tags",
  "folderId",
  "collectionIds",
];

const CREATE_ITEM_FIELDS: readonly PropertyKey[] = [...UPDATE_ITEM_FIELDS, "type"];

// Server actions can be called with anything, so don't trust the id's type
function isValidItemId(itemId: unknown): itemId is string {
  return typeof itemId === "string" && itemId.length > 0;
}

function isUpdateItemField(field: PropertyKey | undefined): field is UpdateItemField {
  return field !== undefined && UPDATE_ITEM_FIELDS.includes(field);
}

function isCreateItemField(field: PropertyKey | undefined): field is CreateItemField {
  return field !== undefined && CREATE_ITEM_FIELDS.includes(field);
}

// Same shape GET /api/items/[id] returns, so the drawer can use it directly
function toItemDetailData(item: ItemDetail): ItemDetailData {
  return {
    ...item,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

type FileCheck = { file: ItemFileData; error?: never } | { file?: never; error: string };

// The browser uploads straight to R2, so check what was actually stored before saving it.
// Anything that fails the upload rules is deleted; keys that aren't the user's are left alone.
async function checkUploadedFile(
  userId: string,
  type: UploadItemType,
  key: string,
  fileName: string,
): Promise<FileCheck> {
  const sameExtension = getFileExtension(key) === getFileExtension(fileName);
  if (!isUserFileKey(userId, key) || !sameExtension || (await isFileKeyInUse(key))) {
    return { error: UPLOAD_AGAIN_ERROR };
  }

  const stored = await getFileInfo(key);
  if (!stored) return { error: UPLOAD_AGAIN_ERROR };

  const error = validateUpload(type, { fileName, ...stored });
  if (error) {
    await deleteFilesQuietly([key]);
    return { error };
  }
  return { file: { key, name: fileName, size: stored.size } };
}

// Free-tier checks, run before any upload is looked at. Existing items stay editable after a downgrade;
// only new items over the limit and new files or images are blocked.
async function getUpgradeError(userId: string, type: string): Promise<CreateItemResult | null> {
  if (isUploadItemType(type) && !(await canUploadFiles(userId)).allowed) {
    return { success: false, error: UPGRADE_MESSAGES.uploads, upgradeRequired: true };
  }
  if (!(await canCreateItem(userId)).allowed) {
    return { success: false, error: UPGRADE_MESSAGES.items, upgradeRequired: true };
  }
  return null;
}

// A folder id from the client must be one of the user's folders; no folder is always fine
async function isAllowedFolder(
  userId: string,
  folderId: string | null | undefined,
): Promise<boolean> {
  return !folderId || isUserFolder(userId, folderId);
}

// Collection ids from the client must all be the user's; leaving them out is always fine
async function areAllowedCollections(
  userId: string,
  collectionIds: string[] | undefined,
): Promise<boolean> {
  return !collectionIds || areUserCollections(userId, collectionIds);
}

export async function createItem(data: unknown): Promise<CreateItemResult> {
  const parsed = createItemSchema.safeParse(data);
  if (!parsed.success) {
    const fieldErrors: CreateItemResult["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (isCreateItemField(field) && !fieldErrors[field]) fieldErrors[field] = issue.message;
    }
    return { success: false, error: INVALID_ERROR, fieldErrors };
  }

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  const { type, fileKey, fileName } = parsed.data;
  let file: ItemFileData | undefined;

  try {
    const upgradeError = await getUpgradeError(userId, type);
    if (upgradeError) return upgradeError;

    if (isUploadItemType(type) && fileKey && fileName) {
      const check = await checkUploadedFile(userId, type, fileKey, fileName);
      if (check.error) return { success: false, error: check.error, fieldErrors: { file: check.error } };
      file = check.file;
    }

    // Checked after the upload so a bad folder still removes the uploaded file
    if (!(await isAllowedFolder(userId, parsed.data.folderId))) {
      if (file) await deleteFilesQuietly([file.key]);
      return FOLDER_NOT_FOUND_RESULT;
    }

    if (!(await areAllowedCollections(userId, parsed.data.collectionIds))) {
      if (file) await deleteFilesQuietly([file.key]);
      return COLLECTION_NOT_FOUND_RESULT;
    }

    const item = await createItemQuery(userId, parsed.data, file);
    if (item) return { success: true, data: toItemDetailData(item) };
  } catch (error) {
    console.error("Create item failed:", error);
  }

  // The item wasn't saved, so don't leave its file behind in storage
  if (file) await deleteFilesQuietly([file.key]);
  return { success: false, error: GENERIC_ERROR };
}

export async function updateItem(itemId: string, data: unknown): Promise<UpdateItemResult> {
  const parsed = updateItemSchema.safeParse(data);
  if (!parsed.success) {
    const fieldErrors: UpdateItemResult["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (isUpdateItemField(field) && !fieldErrors[field]) fieldErrors[field] = issue.message;
    }
    return { success: false, error: INVALID_ERROR, fieldErrors };
  }

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  if (!isValidItemId(itemId)) return { success: false, error: NOT_FOUND_ERROR };

  try {
    if (!(await isAllowedFolder(userId, parsed.data.folderId))) return FOLDER_NOT_FOUND_RESULT;
    if (!(await areAllowedCollections(userId, parsed.data.collectionIds))) {
      return COLLECTION_NOT_FOUND_RESULT;
    }
    const item = await updateItemQuery(userId, itemId, parsed.data);
    if (!item) return { success: false, error: NOT_FOUND_ERROR };
    return { success: true, data: toItemDetailData(item) };
  } catch (error) {
    console.error("Update item failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

// Bulk move and drag-and-drop. folderId null takes the items out of their folders.
export async function moveItemsToFolder(
  itemIds: unknown,
  folderId: unknown,
): Promise<MoveItemsResult> {
  const parsed = moveItemsSchema.safeParse({ itemIds, folderId });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? INVALID_ERROR };
  }

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  try {
    const target = parsed.data.folderId;
    if (!(await isAllowedFolder(userId, target))) {
      return { success: false, error: FOLDER_NOT_FOUND_ERROR };
    }
    const moved = await moveItemsToFolderQuery(userId, parsed.data.itemIds, target);
    if (moved === 0) return { success: false, error: MOVE_NOT_FOUND_ERROR };
    return { success: true, data: { moved } };
  } catch (error) {
    console.error("Move items failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

// Flips the item's stored favorite flag; the client's current value isn't trusted
export async function toggleItemFavorite(itemId: string): Promise<ToggleFavoriteResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  if (!isValidItemId(itemId)) return { success: false, error: NOT_FOUND_ERROR };

  try {
    const result = await toggleItemFavoriteQuery(userId, itemId);
    if (!result) return { success: false, error: NOT_FOUND_ERROR };
    return { success: true, data: result };
  } catch (error) {
    console.error("Toggle item favorite failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

export async function toggleItemPin(itemId: string): Promise<TogglePinResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  if (!isValidItemId(itemId)) return { success: false, error: NOT_FOUND_ERROR };

  try {
    const result = await toggleItemPinQuery(userId, itemId);
    if (!result) return { success: false, error: NOT_FOUND_ERROR };
    return { success: true, data: result };
  } catch (error) {
    console.error("Toggle item pin failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

export async function deleteItem(itemId: string): Promise<DeleteItemResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  if (!isValidItemId(itemId)) return { success: false, error: NOT_FOUND_ERROR };

  try {
    const deleted = await deleteItemQuery(userId, itemId);
    if (!deleted) return { success: false, error: NOT_FOUND_ERROR };
    if (deleted.fileKey) await deleteFilesQuietly([deleted.fileKey]);
    return { success: true, data: { id: itemId } };
  } catch (error) {
    console.error("Delete item failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}
