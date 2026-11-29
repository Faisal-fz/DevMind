import { z } from "zod";
import { CREATABLE_ITEM_TYPES, hasUrlField } from "@/lib/constants/item-types";

// An empty field clears the value, so "" is saved as null
function emptyToNull(value: string | null | undefined): string | null | undefined {
  return value === "" ? null : value;
}

// Content keeps its whitespace (code indentation matters); only a blank value becomes null
const contentSchema = z
  .string()
  .nullable()
  .optional()
  .transform((value) => (value?.trim() === "" ? null : value));

const trimmedTextSchema = z.string().trim().nullable().optional().transform(emptyToNull);

const urlSchema = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform(emptyToNull)
  .pipe(
    z
      .url({ protocol: /^https?$/, error: "Enter a valid http(s) URL" })
      .nullable()
      .optional(),
  );

const tagsSchema = z
  .array(z.string().trim().min(1, "Tags can't be empty"))
  // Tag names are unique, so a repeated tag would make the connect-or-create fail
  .transform((tags) => [...new Set(tags)]);

export const updateItemSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  description: trimmedTextSchema,
  content: contentSchema,
  url: urlSchema,
  language: trimmedTextSchema,
  tags: tagsSchema,
});

export type UpdateItemInput = z.input<typeof updateItemSchema>;
export type UpdateItemData = z.output<typeof updateItemSchema>;

export const createItemSchema = updateItemSchema
  .extend({
    type: z.enum(CREATABLE_ITEM_TYPES, { error: "Choose an item type" }),
  })
  .superRefine((data, ctx) => {
    if (hasUrlField(data.type) && !data.url) {
      ctx.addIssue({ code: "custom", path: ["url"], message: "URL is required" });
    }
  });

export type CreateItemInput = z.input<typeof createItemSchema>;
export type CreateItemData = z.output<typeof createItemSchema>;

// Splits the comma-separated tags field into trimmed, non-empty tag names
export function parseTagsInput(value: string): string[] {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
}
