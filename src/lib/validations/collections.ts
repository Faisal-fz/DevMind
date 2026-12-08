import { z } from "zod";

// Upper bounds, so one request can't store huge values
export const COLLECTION_LIMITS = {
  name: 100,
  description: 2000,
} as const;

function tooLong(label: string, max: number): string {
  return `${label} must be ${max.toLocaleString("en-US")} characters or fewer`;
}

export const collectionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(COLLECTION_LIMITS.name, tooLong("Name", COLLECTION_LIMITS.name)),
  // A blank description is saved as null
  description: z
    .string()
    .trim()
    .max(COLLECTION_LIMITS.description, tooLong("Description", COLLECTION_LIMITS.description))
    .nullable()
    .optional()
    .transform((value) => (value ? value : null)),
});

export type CollectionInput = z.input<typeof collectionSchema>;
export type CollectionData = z.output<typeof collectionSchema>;
