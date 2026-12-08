import { describe, expect, it } from "vitest";
import { COLLECTION_LIMITS, collectionSchema } from "./collections";

describe("collectionSchema", () => {
  it("trims the name and description", () => {
    expect(collectionSchema.parse({ name: "  React  ", description: " Hooks " })).toEqual({
      name: "React",
      description: "Hooks",
    });
  });

  it("saves a missing or blank description as null", () => {
    expect(collectionSchema.parse({ name: "React" }).description).toBeNull();
    expect(collectionSchema.parse({ name: "React", description: "   " }).description).toBeNull();
    expect(collectionSchema.parse({ name: "React", description: null }).description).toBeNull();
  });

  it("requires a name", () => {
    const result = collectionSchema.safeParse({ name: "   " });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Name is required");
  });

  it("rejects a name over the limit", () => {
    const result = collectionSchema.safeParse({ name: "a".repeat(COLLECTION_LIMITS.name + 1) });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Name must be 100 characters or fewer");
  });

  it("accepts a name at the limit", () => {
    const name = "a".repeat(COLLECTION_LIMITS.name);
    expect(collectionSchema.parse({ name }).name).toBe(name);
  });

  it("rejects a description over the limit", () => {
    const result = collectionSchema.safeParse({
      name: "React",
      description: "a".repeat(COLLECTION_LIMITS.description + 1),
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Description must be 2,000 characters or fewer");
  });

  it("rejects non-string values", () => {
    expect(collectionSchema.safeParse({ name: 42 }).success).toBe(false);
    expect(collectionSchema.safeParse({ name: "React", description: 42 }).success).toBe(false);
  });
});
