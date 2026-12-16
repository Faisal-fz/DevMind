import { describe, expect, it } from "vitest";
import { z } from "zod";
import { getFieldErrors } from "./field-errors";

const schema = z.object({
  name: z.string().min(3, "Too short").regex(/^[a-z]+$/, "Letters only"),
  tags: z.array(z.string("Not a tag")),
});

function getError(input: unknown): z.ZodError {
  const parsed = schema.safeParse(input);
  if (parsed.success) throw new Error("Expected invalid input");
  return parsed.error;
}

describe("getFieldErrors", () => {
  it("keeps only the first message for a field", () => {
    const error = getError({ name: "1", tags: [] });
    expect(error.issues).toHaveLength(2);
    expect(getFieldErrors(error, ["name", "tags"])).toEqual({ name: "Too short" });
  });

  it("puts an error inside a list on the list's field", () => {
    const error = getError({ name: "react", tags: ["ok", 1] });
    expect(getFieldErrors(error, ["name", "tags"])).toEqual({ tags: "Not a tag" });
  });

  it("leaves out fields that aren't listed", () => {
    const error = getError({ name: "1", tags: [1] });
    expect(getFieldErrors(error, ["tags"])).toEqual({ tags: "Not a tag" });
  });

  it("returns nothing when the input isn't an object", () => {
    expect(getFieldErrors(getError(null), ["name", "tags"])).toEqual({});
  });
});
