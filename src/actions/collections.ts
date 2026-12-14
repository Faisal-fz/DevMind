"use server";

import { auth } from "@/auth";
import {
  createCollection as createCollectionQuery,
  deleteCollection as deleteCollectionQuery,
  getCollectionOptions as getCollectionOptionsQuery,
  toggleCollectionFavorite as toggleCollectionFavoriteQuery,
  updateCollection as updateCollectionQuery,
} from "@/lib/db/collections";
import { canCreateCollection } from "@/lib/billing/limits";
import { UPGRADE_MESSAGES } from "@/lib/constants/billing";
import { GENERIC_ERROR, SIGNED_OUT_ERROR } from "@/lib/constants/errors";
import { collectionSchema, type CollectionData } from "@/lib/validations/collections";
import type {
  CollectionField,
  CollectionOptionsResult,
  CollectionResult,
  DeleteCollectionResult,
} from "@/types/collections";
import type { ToggleFavoriteResult } from "@/types/favorites";

const INVALID_ERROR = "Please fix the highlighted fields.";
const NOT_FOUND_ERROR = "Collection not found.";

const COLLECTION_FIELDS: readonly PropertyKey[] = ["name", "description"];

function isCollectionField(field: PropertyKey | undefined): field is CollectionField {
  return field !== undefined && COLLECTION_FIELDS.includes(field);
}

// Server actions can be called with anything, so don't trust the id's type
function isValidCollectionId(collectionId: unknown): collectionId is string {
  return typeof collectionId === "string" && collectionId.length > 0;
}

type ParsedCollection =
  | { data: CollectionData; error?: never }
  | { data?: never; error: CollectionResult };

function parseCollection(input: unknown): ParsedCollection {
  const parsed = collectionSchema.safeParse(input);
  if (parsed.success) return { data: parsed.data };

  const fieldErrors: CollectionResult["fieldErrors"] = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (isCollectionField(field) && !fieldErrors[field]) fieldErrors[field] = issue.message;
  }
  return { error: { success: false, error: INVALID_ERROR, fieldErrors } };
}

async function getUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

// The user's collections for the collection picker in the new item dialog and the drawer
export async function getCollectionOptions(): Promise<CollectionOptionsResult> {
  const userId = await getUserId();
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  try {
    return { success: true, data: await getCollectionOptionsQuery(userId) };
  } catch (error) {
    console.error("Load collection options failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

export async function createCollection(input: unknown): Promise<CollectionResult> {
  const { data, error } = parseCollection(input);
  if (error) return error;

  const userId = await getUserId();
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  try {
    if (!(await canCreateCollection(userId)).allowed) {
      return { success: false, error: UPGRADE_MESSAGES.collections, upgradeRequired: true };
    }
    const collection = await createCollectionQuery(userId, data);
    return { success: true, data: collection };
  } catch (error) {
    console.error("Create collection failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

// Edits a collection's name and description
export async function updateCollection(
  collectionId: string,
  input: unknown,
): Promise<CollectionResult> {
  const { data, error } = parseCollection(input);
  if (error) return error;

  const userId = await getUserId();
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  if (!isValidCollectionId(collectionId)) return { success: false, error: NOT_FOUND_ERROR };

  try {
    const collection = await updateCollectionQuery(userId, collectionId, data);
    if (!collection) return { success: false, error: NOT_FOUND_ERROR };
    return { success: true, data: collection };
  } catch (error) {
    console.error("Update collection failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

// Flips the collection's stored favorite flag; the client's current value isn't trusted
export async function toggleCollectionFavorite(
  collectionId: string,
): Promise<ToggleFavoriteResult> {
  const userId = await getUserId();
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  if (!isValidCollectionId(collectionId)) return { success: false, error: NOT_FOUND_ERROR };

  try {
    const result = await toggleCollectionFavoriteQuery(userId, collectionId);
    if (!result) return { success: false, error: NOT_FOUND_ERROR };
    return { success: true, data: result };
  } catch (error) {
    console.error("Toggle collection favorite failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

// Deletes the collection only; its items stay and are just no longer in it
export async function deleteCollection(collectionId: string): Promise<DeleteCollectionResult> {
  const userId = await getUserId();
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  if (!isValidCollectionId(collectionId)) return { success: false, error: NOT_FOUND_ERROR };

  try {
    const deleted = await deleteCollectionQuery(userId, collectionId);
    if (!deleted) return { success: false, error: NOT_FOUND_ERROR };
    return { success: true, data: { id: collectionId } };
  } catch (error) {
    console.error("Delete collection failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}
