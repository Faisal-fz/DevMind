import { z } from "zod";
import {
  DEFAULT_EDITOR_PREFERENCES,
  EDITOR_FONT_SIZES,
  EDITOR_TAB_SIZES,
  EDITOR_THEMES,
  type EditorPreferences,
} from "@/lib/constants/editor-preferences";

function oneOf<const T extends readonly number[]>(values: T, message: string) {
  return z
    .number()
    .refine((value): value is T[number] => values.includes(value), { message })
    .transform((value) => value as T[number]);
}

const fontSizeSchema = oneOf(EDITOR_FONT_SIZES, "Choose a font size from the list.");
const tabSizeSchema = oneOf(EDITOR_TAB_SIZES, "Choose a tab size from the list.");
const themeSchema = z.enum(EDITOR_THEMES, { message: "Choose a theme from the list." });

// What the update action accepts: the full set of preferences, every field required
export const editorPreferencesSchema = z.object({
  fontSize: fontSizeSchema,
  tabSize: tabSizeSchema,
  wordWrap: z.boolean(),
  minimap: z.boolean(),
  theme: themeSchema,
}) satisfies z.ZodType<EditorPreferences, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pick<T>(schema: z.ZodType<T, unknown>, value: unknown, fallback: T): T {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : fallback;
}

// Reads the stored JSON column: missing, unknown or invalid fields fall back to their defaults one by one
export function parseEditorPreferences(stored: unknown): EditorPreferences {
  const value = isRecord(stored) ? stored : {};
  const defaults = DEFAULT_EDITOR_PREFERENCES;
  return {
    fontSize: pick(fontSizeSchema, value.fontSize, defaults.fontSize),
    tabSize: pick(tabSizeSchema, value.tabSize, defaults.tabSize),
    wordWrap: pick(z.boolean(), value.wordWrap, defaults.wordWrap),
    minimap: pick(z.boolean(), value.minimap, defaults.minimap),
    theme: pick(themeSchema, value.theme, defaults.theme),
  };
}
