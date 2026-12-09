"use server";

import { auth } from "@/auth";
import {
  getEditorPreferences as getEditorPreferencesQuery,
  updateEditorPreferences as updateEditorPreferencesQuery,
} from "@/lib/db/editor-preferences";
import { GENERIC_ERROR, SIGNED_OUT_ERROR } from "@/lib/constants/errors";
import { editorPreferencesSchema } from "@/lib/validations/editor-preferences";
import type { EditorPreferencesResult } from "@/types/editor-preferences";

const INVALID_ERROR = "Those editor settings aren't valid.";

export async function getEditorPreferences(): Promise<EditorPreferencesResult> {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

    const preferences = await getEditorPreferencesQuery(userId);
    if (!preferences) return { success: false, error: SIGNED_OUT_ERROR };
    return { success: true, data: preferences };
  } catch (error) {
    console.error("Load editor preferences failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

export async function updateEditorPreferences(data: unknown): Promise<EditorPreferencesResult> {
  const parsed = editorPreferencesSchema.safeParse(data);
  if (!parsed.success) return { success: false, error: INVALID_ERROR };

  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

    const updated = await updateEditorPreferencesQuery(userId, parsed.data);
    if (!updated) return { success: false, error: SIGNED_OUT_ERROR };
    return { success: true, data: parsed.data };
  } catch (error) {
    console.error("Update editor preferences failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}
