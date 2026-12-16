import { describe, expect, it } from "vitest";
import {
  AI_CONTENT_LIMIT,
  AI_EXPLAIN_CONTENT_LIMIT,
  AI_OPTIMIZE_CONTENT_LIMIT,
} from "@/lib/constants/ai";
import {
  explainCodeSchema,
  generateAutoTagsSchema,
  generateDescriptionSchema,
  optimizePromptSchema,
} from "./ai";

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

describe("generateDescriptionSchema", () => {
  const base = { type: "snippet", title: "", tags: [] };

  it("trims values and cuts content to the AI limit", () => {
    const result = generateDescriptionSchema.parse({
      ...base,
      title: " useAuth ",
      content: "a".repeat(AI_CONTENT_LIMIT + 1),
      language: " typescript ",
      tags: ["react"],
    });

    expect(result).toEqual({
      type: "snippet",
      title: "useAuth",
      content: "a".repeat(AI_CONTENT_LIMIT),
      language: "typescript",
      tags: ["react"],
    });
  });

  it.each([
    ["title", { title: "useAuth" }],
    ["content", { content: "code" }],
    ["URL", { type: "link", url: "https://react.dev" }],
    ["file name", { type: "file", fileName: "schema.sql" }],
  ])("accepts an item with only a %s", (_label, fields) => {
    expect(generateDescriptionSchema.safeParse({ ...base, ...fields }).success).toBe(true);
  });

  it("rejects an item with nothing to describe", () => {
    const result = generateDescriptionSchema.safeParse({
      ...base,
      title: " ",
      content: "\n",
      language: "typescript",
      tags: ["react"],
    });

    expect(result.error?.issues[0]?.message).toBe("Fill in some details first");
  });

  it("rejects unknown types and values an item couldn't hold", () => {
    const invalid = [
      { type: "recipe" },
      { title: "a".repeat(201) },
      { content: "a".repeat(100_001) },
      { url: "a".repeat(2001) },
      { fileName: "a".repeat(256) },
      { tags: Array.from({ length: 21 }, (_, index) => `tag-${index}`) },
    ];
    for (const fields of invalid) {
      expect(generateDescriptionSchema.safeParse({ ...base, title: "ok", ...fields }).success).toBe(false);
    }
    expect(generateDescriptionSchema.safeParse(null).success).toBe(false);
  });
});

describe("explainCodeSchema", () => {
  const base = { type: "snippet", content: "const a = 1;", language: "typescript" };

  it("accepts code without a language", () => {
    expect(explainCodeSchema.parse({ ...base, language: null })).toEqual({
      ...base,
      language: null,
      isCutOff: false,
    });
  });

  it("cuts long code and marks it as cut off", () => {
    const atLimit = explainCodeSchema.parse({ ...base, content: "a".repeat(AI_EXPLAIN_CONTENT_LIMIT) });
    const overLimit = explainCodeSchema.parse({
      ...base,
      content: "a".repeat(AI_EXPLAIN_CONTENT_LIMIT + 1),
    });

    expect(atLimit.isCutOff).toBe(false);
    expect(overLimit.isCutOff).toBe(true);
    expect(overLimit.content).toHaveLength(AI_EXPLAIN_CONTENT_LIMIT);
  });

  it("rejects other types, blank code and values an item couldn't hold", () => {
    const invalid = [
      { type: "prompt" },
      { content: " \n" },
      { content: "a".repeat(100_001) },
      { language: "a".repeat(51) },
    ];
    for (const fields of invalid) {
      expect(explainCodeSchema.safeParse({ ...base, ...fields }).success).toBe(false);
    }
    expect(explainCodeSchema.safeParse(null).success).toBe(false);
  });
});

describe("optimizePromptSchema", () => {
  it("trims the prompt and accepts it up to the limit", () => {
    const content = "a".repeat(AI_OPTIMIZE_CONTENT_LIMIT);

    expect(optimizePromptSchema.parse({ content: ` ${content}\n` })).toEqual({ content });
  });

  it("refuses a longer prompt instead of cutting it", () => {
    const result = optimizePromptSchema.safeParse({
      content: "a".repeat(AI_OPTIMIZE_CONTENT_LIMIT + 1),
    });

    expect(result.error?.issues[0]?.message).toContain("too long to optimize");
    expect(result.error?.issues[0]?.message).toContain("8,000");
  });

  it("rejects blank and missing prompts", () => {
    for (const data of [{ content: " \n" }, { content: null }, {}, null]) {
      expect(optimizePromptSchema.safeParse(data).success).toBe(false);
    }
  });
});
