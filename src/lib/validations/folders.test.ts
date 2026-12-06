import { describe, expect, it } from "vitest";
import { folderSchema } from "./folders";

function getMessages(input: unknown): Record<string, string> {
  const result = folderSchema.safeParse(input);
  if (result.success) return {};
  return Object.fromEntries(result.error.issues.map((issue) => [issue.path[0], issue.message]));
}

describe("folderSchema", () => {
  it("trims the name", () => {
    expect(folderSchema.parse({ name: "  Screenshots ", color: "blue" })).toEqual({
      name: "Screenshots",
      color: "blue",
    });
  });

  it("requires a name", () => {
    expect(getMessages({ name: "   ", color: "blue" })).toEqual({ name: "Name is required" });
  });

  it("allows names up to 50 characters", () => {
    expect(folderSchema.safeParse({ name: "a".repeat(50), color: "gray" }).success).toBe(true);
    expect(getMessages({ name: "a".repeat(51), color: "gray" })).toEqual({
      name: "Name must be 50 characters or less",
    });
  });

  it("counts the length after trimming", () => {
    expect(folderSchema.safeParse({ name: ` ${"a".repeat(50)} `, color: "gray" }).success).toBe(
      true,
    );
  });

  it("only accepts palette colors", () => {
    expect(getMessages({ name: "Docs", color: "#ff0000" })).toEqual({ color: "Choose a color" });
    expect(getMessages({ name: "Docs" })).toEqual({ color: "Choose a color" });
  });
});
