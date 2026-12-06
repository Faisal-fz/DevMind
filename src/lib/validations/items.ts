import { z } from "zod";
import { CREATABLE_ITEM_TYPES, hasUrlField } from "@/lib/constants/item-types";
import {
  UPLOAD_ITEM_TYPES,
  isUploadItemType,
  sanitizeFileName,
  validateUpload,
} from "@/lib/uploads";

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
  // Files and images only: leave out to keep the folder, "" or null for no folder
  folderId: trimmedTextSchema.optional(),
});

export type UpdateItemInput = z.input<typeof updateItemSchema>;
export type UpdateItemData = z.output<typeof updateItemSchema>;

export const createItemSchema = updateItemSchema
  .extend({
    type: z.enum(CREATABLE_ITEM_TYPES, { error: "Choose an item type" }),
    // R2 key returned by POST /api/upload; the server checks it belongs to the user
    fileKey: z.string().trim().optional(),
    fileName: z.string().transform(sanitizeFileName).optional(),
  })
  .superRefine((data, ctx) => {
    if (hasUrlField(data.type) && !data.url) {
      ctx.addIssue({ code: "custom", path: ["url"], message: "URL is required" });
    }
    if (isUploadItemType(data.type) && (!data.fileKey || !data.fileName)) {
      ctx.addIssue({ code: "custom", path: ["file"], message: "Choose a file to upload" });
    }
  });

export type CreateItemInput = z.input<typeof createItemSchema>;
export type CreateItemData = z.output<typeof createItemSchema>;

// Most items one move can touch, so a single request can't update an unbounded list
export const MOVE_ITEMS_LIMIT = 100;

// Bulk move and drag-and-drop: the items to move and the target folder, or null for no folder
export const moveItemsSchema = z.object({
  itemIds: z
    .array(z.string().min(1))
    .min(1, "Select at least one item")
    .max(MOVE_ITEMS_LIMIT, `You can move up to ${MOVE_ITEMS_LIMIT} items at once`)
    .transform((ids) => [...new Set(ids)]),
  folderId: z.string().trim().min(1).nullable(),
});

export type MoveItemsData = z.output<typeof moveItemsSchema>;

// POST /api/upload: the file the browser is about to upload
export const uploadRequestSchema = z
  .object({
    type: z.enum(UPLOAD_ITEM_TYPES, { error: "Choose the file or image type" }),
    fileName: z.string().transform(sanitizeFileName).pipe(z.string().min(1, "File name is required")),
    contentType: z.string(),
    size: z.number(),
  })
  .superRefine((data, ctx) => {
    const error = validateUpload(data.type, data);
    if (error) ctx.addIssue({ code: "custom", path: ["file"], message: error });
  });

export type UploadRequestData = z.output<typeof uploadRequestSchema>;

// Splits the comma-separated tags field into trimmed, non-empty tag names
export function parseTagsInput(value: string): string[] {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
}
