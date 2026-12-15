import { z } from "zod";
import { AI_CONTENT_LIMIT } from "@/lib/constants/ai";
import { ITEM_LIMITS } from "@/lib/validations/items";

export const generateAutoTagsSchema = z
  .object({
    title: z.string().trim().max(ITEM_LIMITS.title, "Title is too long"),
    content: z
      .string()
      .max(ITEM_LIMITS.content, "Content is too long")
      .transform((value) => value.trim().slice(0, AI_CONTENT_LIMIT)),
  })
  .refine((data) => data.title !== "" || data.content !== "", "Add a title or content first");

export type GenerateAutoTagsInput = z.input<typeof generateAutoTagsSchema>;
export type GenerateAutoTagsData = z.output<typeof generateAutoTagsSchema>;
