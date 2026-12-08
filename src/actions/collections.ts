"use server";

import { auth } from "@/auth";
import {
  createCollection as createCollectionQuery,
  getCollectionOptions as getCollectionOptionsQuery,
} from "@/lib/db/collections";
import { GENERIC_ERROR, SIGNED_OUT_ERROR } from "@/lib/constants/errors";
import { collectionSchema } from "@/lib/validations/collections";
import type {
  CollectionField,
  CollectionOptionsResult,
  CollectionResult,
} from "@/types/collections";

const INVALID_ERROR = "Please fix the highlighted fields.";

const COLLECTION_FIELDS: readonly PropertyKey[] = ["name", "description"];

function isCollectionField(field: PropertyKey | undefined): field is CollectionField {
  return field !== undefined && COLLECTION_FIELDS.includes(field);
}

// The user's collections for the collection picker in the new item dialog and the drawer
export async function getCollectionOptions(): Promise<CollectionOptionsResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  try {
    return { success: true, data: await getCollectionOptionsQuery(userId) };
  } catch (error) {
    console.error("Load collection options failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

export async function createCollection(input: unknown): Promise<CollectionResult> {
  const parsed = collectionSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: CollectionResult["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (isCollectionField(field) && !fieldErrors[field]) fieldErrors[field] = issue.message;
    }
    return { success: false, error: INVALID_ERROR, fieldErrors };
  }

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  try {
    const collection = await createCollectionQuery(userId, parsed.data);
    return { success: true, data: collection };
  } catch (error) {
    console.error("Create collection failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}
