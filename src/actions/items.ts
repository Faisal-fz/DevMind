"use server";

import { auth } from "@/auth";
import {
  createItem as createItemQuery,
  deleteItem as deleteItemQuery,
  updateItem as updateItemQuery,
  type ItemDetail,
} from "@/lib/db/items";
import { createItemSchema, updateItemSchema } from "@/lib/validations/items";
import type {
  CreateItemField,
  CreateItemResult,
  DeleteItemResult,
  ItemDetailData,
  UpdateItemField,
  UpdateItemResult,
} from "@/types/items";

const GENERIC_ERROR = "Something went wrong. Please try again.";
const SIGNED_OUT_ERROR = "Your session has expired. Please sign in again.";
const NOT_FOUND_ERROR = "Item not found.";
const INVALID_ERROR = "Please fix the highlighted fields.";

const UPDATE_ITEM_FIELDS: readonly PropertyKey[] = [
  "title",
  "description",
  "content",
  "url",
  "language",
  "tags",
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

  try {
    const item = await createItemQuery(userId, parsed.data);
    if (!item) return { success: false, error: GENERIC_ERROR };
    return { success: true, data: toItemDetailData(item) };
  } catch (error) {
    console.error("Create item failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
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
    const item = await updateItemQuery(userId, itemId, parsed.data);
    if (!item) return { success: false, error: NOT_FOUND_ERROR };
    return { success: true, data: toItemDetailData(item) };
  } catch (error) {
    console.error("Update item failed:", error);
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
    return { success: true, data: { id: itemId } };
  } catch (error) {
    console.error("Delete item failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}
