import { z } from "zod";
import {
  AI_CONTENT_LIMIT,
  AI_EXPLAIN_CONTENT_LIMIT,
  AI_OPTIMIZE_CONTENT_LIMIT,
} from "@/lib/constants/ai";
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

// Only the types shown in the code editor; the rest are readable as they are
export const explainCodeSchema = z
  .object({
    type: z.enum(["snippet", "command"], "Only snippets and commands can be explained"),
    content: z
      .string()
      .max(ITEM_LIMITS.content, "Content is too long")
      .trim()
      .min(1, "There's no code to explain"),
    language: z.string().trim().max(ITEM_LIMITS.language, "Language is too long").nullable(),
  })
  .transform((data) => ({
    ...data,
    content: data.content.slice(0, AI_EXPLAIN_CONTENT_LIMIT),
    // Tells the model to mention that it only saw the beginning
    isCutOff: data.content.length > AI_EXPLAIN_CONTENT_LIMIT,
  }));

export type ExplainCodeData = z.output<typeof explainCodeSchema>;

export const optimizePromptSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "There's no prompt to optimize")
    .max(
      AI_OPTIMIZE_CONTENT_LIMIT,
      `This prompt is too long to optimize. The limit is ${AI_OPTIMIZE_CONTENT_LIMIT.toLocaleString("en-US")} characters.`,
    ),
});

export type OptimizePromptData = z.output<typeof optimizePromptSchema>;
