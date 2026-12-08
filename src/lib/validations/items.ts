import { z } from "zod";
import { CREATABLE_ITEM_TYPES, hasUrlField } from "@/lib/constants/item-types";
import {
  UPLOAD_ITEM_TYPES,
  isUploadItemType,
  sanitizeFileName,
  validateUpload,
} from "@/lib/uploads";

// Upper bounds, so one request can't store huge values or create thousands of tags
export const ITEM_LIMITS = {
  title: 200,
  description: 2000,
  content: 100_000,
  url: 2000,
  language: 50,
  tag: 50,
  tags: 20,
  collections: 50,
} as const;

function tooLong(label: string, max: number): string {
  return `${label} must be ${max.toLocaleString("en-US")} characters or fewer`;
}

// An empty field clears the value, so "" is saved as null
function emptyToNull(value: string | null | undefined): string | null | undefined {
  return value === "" ? null : value;
}

// Content keeps its whitespace (code indentation matters); only a blank value becomes null
const contentSchema = z
  .string()
  .max(ITEM_LIMITS.content, tooLong("Content", ITEM_LIMITS.content))
  .nullable()
  .optional()
  .transform((value) => (value?.trim() === "" ? null : value));

function trimmedTextSchema(label: string, max: number) {
  return z.string().trim().max(max, tooLong(label, max)).nullable().optional().transform(emptyToNull);
}

const urlSchema = z
  .string()
  .trim()
  .max(ITEM_LIMITS.url, tooLong("URL", ITEM_LIMITS.url))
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
  .array(
    z
      .string()
      .trim()
      .min(1, "Tags can't be empty")
      .max(ITEM_LIMITS.tag, `Each tag must be ${ITEM_LIMITS.tag} characters or fewer`),
  )
  .max(ITEM_LIMITS.tags, `Add up to ${ITEM_LIMITS.tags} tags`)
  // Tag names are unique, so a repeated tag would make the connect-or-create fail
  .transform((tags) => [...new Set(tags)]);

// Leave out to keep the item's collections, [] to take it out of all of them
const collectionIdsSchema = z
  .array(z.string().trim().min(1, "Choose a valid collection"))
  .max(ITEM_LIMITS.collections, `Add to up to ${ITEM_LIMITS.collections} collections`)
  // A repeated id would try to create the same item-collection link twice
  .transform((ids) => [...new Set(ids)])
  .optional();

export const updateItemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(ITEM_LIMITS.title, tooLong("Title", ITEM_LIMITS.title)),
  description: trimmedTextSchema("Description", ITEM_LIMITS.description),
  content: contentSchema,
  url: urlSchema,
  language: trimmedTextSchema("Language", ITEM_LIMITS.language),
  tags: tagsSchema,
  // Files and images only: leave out to keep the folder, "" or null for no folder
  folderId: z.string().trim().nullable().optional().transform(emptyToNull).optional(),
  collectionIds: collectionIdsSchema,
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
