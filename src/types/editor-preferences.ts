import type { EditorPreferences } from "@/lib/constants/editor-preferences";

export interface EditorPreferencesResult {
  success: boolean;
  data?: EditorPreferences;
  error?: string;
}
