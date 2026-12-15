import { z } from "zod";
import { AI_MAX_TAGS } from "@/lib/constants/ai";
import { ITEM_LIMITS } from "@/lib/validations/items";

// JSON mode guarantees valid JSON but not its shape, and the model sometimes returns a bare array
const suggestedTagsSchema = z.union([
  z.object({ tags: z.array(z.string()) }).transform(({ tags }) => tags),
  z.array(z.string()),
]);

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// "#React Hooks" -> "react-hooks". Commas would split one tag into two in the comma-separated tags field.
function normalizeTag(tag: string): string {
  return tag
    .toLowerCase()
    .replace(/^[\s#]+/, "")
    .trim()
    .replace(/[\s,]+/g, "-");
}

// Turns the model's answer into clean tags; empty when the answer can't be used
export function parseSuggestedTags(text: string): string[] {
  const parsed = suggestedTagsSchema.safeParse(parseJson(text));
  if (!parsed.success) return [];
  const tags = parsed.data
    .map(normalizeTag)
    .filter((tag) => tag.length > 0 && tag.length <= ITEM_LIMITS.tag);
  return [...new Set(tags)].slice(0, AI_MAX_TAGS);
}
