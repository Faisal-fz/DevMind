import { describe, expect, it } from "vitest";
import { ITEM_LIMITS } from "@/lib/validations/items";
import { cleanDescription } from "./description";

describe("cleanDescription", () => {
  it("joins lines into one paragraph", () => {
    expect(cleanDescription("\n React auth hook.\n\nHandles  sign-in. ")).toBe(
      "React auth hook. Handles sign-in.",
    );
  });

  it("removes quotes around the whole answer only", () => {
    expect(cleanDescription('"React auth hook."')).toBe("React auth hook.");
    expect(cleanDescription('"use client" comes before "use server"')).toBe(
      '"use client" comes before "use server"',
    );
  });

  it("returns an empty string when there is no text", () => {
    expect(cleanDescription(" \n ")).toBe("");
    expect(cleanDescription('""')).toBe("");
  });

  it("keeps within the description limit", () => {
    expect(cleanDescription("a".repeat(5000))).toHaveLength(ITEM_LIMITS.description);
  });
});
