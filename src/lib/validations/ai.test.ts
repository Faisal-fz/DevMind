import { describe, expect, it } from "vitest";
import { AI_CONTENT_LIMIT } from "@/lib/constants/ai";
import { generateAutoTagsSchema } from "./ai";

describe("generateAutoTagsSchema", () => {
  it("trims the title and cuts content to the AI limit", () => {
    const result = generateAutoTagsSchema.parse({
      title: " useAuth ",
      content: "a".repeat(AI_CONTENT_LIMIT + 1),
    });

    expect(result).toEqual({ title: "useAuth", content: "a".repeat(AI_CONTENT_LIMIT) });
  });

  it("needs a title or content, not both", () => {
    expect(generateAutoTagsSchema.safeParse({ title: "useAuth", content: "" }).success).toBe(true);
    expect(generateAutoTagsSchema.safeParse({ title: "", content: "code" }).success).toBe(true);
    expect(generateAutoTagsSchema.safeParse({ title: " ", content: "\n" }).success).toBe(false);
  });

  it("rejects values an item couldn't hold", () => {
    expect(generateAutoTagsSchema.safeParse({ title: "a".repeat(201), content: "" }).success).toBe(false);
    expect(generateAutoTagsSchema.safeParse({ title: "a", content: "a".repeat(100_001) }).success).toBe(false);
    expect(generateAutoTagsSchema.safeParse(null).success).toBe(false);
  });
});
