import type { ZodError } from "zod";

// The first message for each listed field; issues on any other field are left out
export function getFieldErrors<Field extends string>(
  error: ZodError,
  fields: readonly Field[],
): Partial<Record<Field, string>> {
  const fieldErrors: Partial<Record<Field, string>> = {};
  for (const issue of error.issues) {
    const field = fields.find((name) => name === issue.path[0]);
    if (field && !fieldErrors[field]) fieldErrors[field] = issue.message;
  }
  return fieldErrors;
}
