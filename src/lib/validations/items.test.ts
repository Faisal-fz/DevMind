import { describe, expect, it } from "vitest";
import { createItemSchema, parseTagsInput, updateItemSchema } from "./items";

const valid = { title: "useAuth Hook", tags: [] };

describe("updateItemSchema", () => {
  it("trims the title and rejects a blank one", () => {
    expect(updateItemSchema.parse({ ...valid, title: "  Hook  " }).title).toBe("Hook");

    const result = updateItemSchema.safeParse({ ...valid, title: "   " });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({ path: ["title"], message: "Title is required" });
  });

  it("saves empty description, language and URL as null", () => {
    const data = updateItemSchema.parse({ ...valid, description: "  ", language: "", url: " " });

    expect(data).toMatchObject({ description: null, language: null, url: null });
  });

  it("leaves fields that weren't sent undefined so they aren't changed", () => {
    const data = updateItemSchema.parse(valid);

    expect(data.description).toBeUndefined();
    expect(data.content).toBeUndefined();
    expect(data.url).toBeUndefined();
    expect(data.language).toBeUndefined();
  });

  it("accepts null for the optional fields", () => {
    const data = updateItemSchema.parse({
      ...valid,
      description: null,
      content: null,
      url: null,
      language: null,
    });

    expect(data).toMatchObject({ description: null, content: null, url: null, language: null });
  });

  it("keeps the content's whitespace but saves blank content as null", () => {
    const code = "  if (x) {\n    return y;\n  }\n";

    expect(updateItemSchema.parse({ ...valid, content: code }).content).toBe(code);
    expect(updateItemSchema.parse({ ...valid, content: " \n " }).content).toBeNull();
  });

  it("accepts http(s) URLs and trims them", () => {
    expect(updateItemSchema.parse({ ...valid, url: " https://example.com " }).url).toBe(
      "https://example.com",
    );
    expect(updateItemSchema.parse({ ...valid, url: "http://localhost:3000" }).url).toBe(
      "http://localhost:3000",
    );
  });

  it("rejects invalid and non-http URLs", () => {
    for (const url of ["not a url", "javascript:alert(1)", "ftp://example.com"]) {
      const result = updateItemSchema.safeParse({ ...valid, url });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0].path).toEqual(["url"]);
    }
  });

  it("trims tags, rejects empty ones and removes duplicates", () => {
    expect(updateItemSchema.parse({ ...valid, tags: [" react ", "hooks", "react"] }).tags).toEqual([
      "react",
      "hooks",
    ]);

    const result = updateItemSchema.safeParse({ ...valid, tags: ["react", "  "] });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["tags", 1]);
  });

  it("requires tags to be an array", () => {
    expect(updateItemSchema.safeParse({ title: "Hook" }).success).toBe(false);
    expect(updateItemSchema.safeParse({ title: "Hook", tags: "react" }).success).toBe(false);
  });
});

describe("createItemSchema", () => {
  it("accepts each creatable type", () => {
    for (const type of ["snippet", "prompt", "command", "note"]) {
      expect(createItemSchema.safeParse({ ...valid, type }).success).toBe(true);
    }
    expect(
      createItemSchema.safeParse({ ...valid, type: "link", url: "https://example.com" }).success,
    ).toBe(true);
  });

  it("rejects file, image, unknown and missing types", () => {
    for (const type of ["file", "image", "video", undefined]) {
      const result = createItemSchema.safeParse({ ...valid, type });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]).toMatchObject({ path: ["type"], message: "Choose an item type" });
    }
  });

  it("requires a URL for a link", () => {
    for (const url of [undefined, "", "   ", null]) {
      const result = createItemSchema.safeParse({ ...valid, type: "link", url });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]).toMatchObject({ path: ["url"], message: "URL is required" });
    }
  });

  it("doesn't require a URL for other types", () => {
    expect(createItemSchema.parse({ ...valid, type: "note" }).url).toBeUndefined();
  });

  it("still rejects non-http URLs for a link", () => {
    const result = createItemSchema.safeParse({ ...valid, type: "link", url: "javascript:alert(1)" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({ path: ["url"], message: "Enter a valid http(s) URL" });
  });

  it("applies the shared title and tag rules", () => {
    const data = createItemSchema.parse({ type: "snippet", title: " Hook ", tags: ["a", "a"] });
    expect(data).toMatchObject({ title: "Hook", tags: ["a"] });

    expect(createItemSchema.safeParse({ type: "snippet", title: " ", tags: [] }).success).toBe(false);
  });
});

describe("parseTagsInput", () => {
  it("splits on commas and trims each tag", () => {
    expect(parseTagsInput("react, hooks ,auth")).toEqual(["react", "hooks", "auth"]);
  });

  it("drops empty entries", () => {
    expect(parseTagsInput(" , react,, ")).toEqual(["react"]);
    expect(parseTagsInput("")).toEqual([]);
  });
});
