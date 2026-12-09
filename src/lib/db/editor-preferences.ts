import { prisma } from "@/lib/prisma";
import type { EditorPreferences } from "@/lib/constants/editor-preferences";
import { parseEditorPreferences } from "@/lib/validations/editor-preferences";

// null when the user no longer exists
export async function getEditorPreferences(userId: string): Promise<EditorPreferences | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { editorPreferences: true },
  });
  return user ? parseEditorPreferences(user.editorPreferences) : null;
}

// Returns false when the user no longer exists
export async function updateEditorPreferences(
  userId: string,
  preferences: EditorPreferences,
): Promise<boolean> {
  const { count } = await prisma.user.updateMany({
    where: { id: userId },
    data: { editorPreferences: { ...preferences } },
  });
  return count > 0;
}
