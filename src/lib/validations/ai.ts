import { z } from "zod";
import { AI_CONTENT_LIMIT } from "@/lib/constants/ai";
import { CREATABLE_ITEM_TYPES } from "@/lib/constants/item-types";
import { ITEM_LIMITS } from "@/lib/validations/items";

const titleSchema = z.string().trim().max(ITEM_LIMITS.title, "Title is too long");

const contentSchema = z
  .string()
  .max(ITEM_LIMITS.content, "Content is too long")
  .transform((value) => value.trim().slice(0, AI_CONTENT_LIMIT));

export const generateAutoTagsSchema = z
  .object({ title: titleSchema, content: contentSchema })
  .refine((data) => data.title !== "" || data.content !== "", "Add a title or content first");

export type GenerateAutoTagsInput = z.input<typeof generateAutoTagsSchema>;
export type GenerateAutoTagsData = z.output<typeof generateAutoTagsSchema>;

// Everything the form has for the item's type; fields the type doesn't show are left out
export const generateDescriptionSchema = z
  .object({
    type: z.enum(CREATABLE_ITEM_TYPES, "Choose an item type"),
    title: titleSchema,
    content: contentSchema.optional(),
    language: z.string().trim().max(ITEM_LIMITS.language, "Language is too long").optional(),
    url: z.string().trim().max(ITEM_LIMITS.url, "URL is too long").optional(),
    fileName: z.string().trim().max(255, "File name is too long").optional(),
    tags: z
      .array(z.string().trim().max(ITEM_LIMITS.tag, "One of the tags is too long"))
      .max(ITEM_LIMITS.tags, "Too many tags"),
  })
  // A type, language or tags alone say too little to describe
  .refine(
    ({ title, content, url, fileName }) => Boolean(title || content || url || fileName),
    "Fill in some details first",
  );

export type GenerateDescriptionInput = z.input<typeof generateDescriptionSchema>;
export type GenerateDescriptionData = z.output<typeof generateDescriptionSchema>;
