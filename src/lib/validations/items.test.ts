import { describe, expect, it } from "vitest";
import {
  ITEM_LIMITS,
  MOVE_ITEMS_LIMIT,
  createItemSchema,
  moveItemsSchema,
  parseTagsInput,
  updateItemSchema,
  uploadRequestSchema,
} from "./items";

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

  it("trims collection ids, removes duplicates and leaves a missing list undefined", () => {
    const data = updateItemSchema.parse({ ...valid, collectionIds: [" col-1 ", "col-2", "col-1"] });

    expect(data.collectionIds).toEqual(["col-1", "col-2"]);
    expect(updateItemSchema.parse({ ...valid, collectionIds: [] }).collectionIds).toEqual([]);
    expect(updateItemSchema.parse(valid).collectionIds).toBeUndefined();
  });

  it("rejects blank collection ids and more than the collection limit", () => {
    const blank = updateItemSchema.safeParse({ ...valid, collectionIds: [""] });
    const tooMany = updateItemSchema.safeParse({
      ...valid,
      collectionIds: Array.from({ length: ITEM_LIMITS.collections + 1 }, (_, i) => `col-${i}`),
    });

    expect(blank.error?.issues[0]).toMatchObject({
      path: ["collectionIds", 0],
      message: "Choose a valid collection",
    });
    expect(tooMany.error?.issues[0]).toMatchObject({
      path: ["collectionIds"],
      message: "Add to up to 50 collections",
    });
  });

  it("trims the folder id, saves a blank one as null and leaves a missing one undefined", () => {
    expect(updateItemSchema.parse({ ...valid, folderId: " folder-1 " }).folderId).toBe("folder-1");
    expect(updateItemSchema.parse({ ...valid, folderId: "  " }).folderId).toBeNull();
    expect(updateItemSchema.parse({ ...valid, folderId: null }).folderId).toBeNull();
    expect(updateItemSchema.parse(valid).folderId).toBeUndefined();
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

  it("accepts values at the length limits", () => {
    const result = updateItemSchema.safeParse({
      title: "t".repeat(ITEM_LIMITS.title),
      description: "d".repeat(ITEM_LIMITS.description),
      content: "c".repeat(ITEM_LIMITS.content),
      language: "l".repeat(ITEM_LIMITS.language),
      tags: Array.from({ length: ITEM_LIMITS.tags }, (_, index) => `tag-${index}`),
    });

    expect(result.success).toBe(true);
  });

  it.each([
    ["title", "Title must be 200 characters or fewer"],
    ["description", "Description must be 2,000 characters or fewer"],
    ["content", "Content must be 100,000 characters or fewer"],
    ["language", "Language must be 50 characters or fewer"],
    ["url", "URL must be 2,000 characters or fewer"],
  ] as const)("rejects a %s over the limit", (field, message) => {
    const result = updateItemSchema.safeParse({ ...valid, [field]: "x".repeat(ITEM_LIMITS[field] + 1) });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({ path: [field], message });
  });

  it("checks the title limit after trimming", () => {
    const title = `  ${"t".repeat(ITEM_LIMITS.title)}  `;

    expect(updateItemSchema.safeParse({ ...valid, title }).success).toBe(true);
  });

  it("rejects a tag that's too long", () => {
    const result = updateItemSchema.safeParse({ ...valid, tags: ["t".repeat(ITEM_LIMITS.tag + 1)] });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ["tags", 0],
      message: "Each tag must be 50 characters or fewer",
    });
  });

  it("rejects more tags than the limit", () => {
    const tags = Array.from({ length: ITEM_LIMITS.tags + 1 }, (_, index) => `tag-${index}`);
    const result = updateItemSchema.safeParse({ ...valid, tags });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({ path: ["tags"], message: "Add up to 20 tags" });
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

  it("rejects unknown and missing types", () => {
    for (const type of ["video", undefined]) {
      const result = createItemSchema.safeParse({ ...valid, type });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]).toMatchObject({ path: ["type"], message: "Choose an item type" });
    }
  });

  it("requires an uploaded file key and name for files and images", () => {
    for (const type of ["file", "image"]) {
      for (const file of [{}, { fileKey: "users/u/a.pdf" }, { fileName: "a.pdf" }]) {
        const result = createItemSchema.safeParse({ ...valid, type, ...file });
        expect(result.success).toBe(false);
        expect(result.error?.issues[0]).toMatchObject({
          path: ["file"],
          message: "Choose a file to upload",
        });
      }
    }
  });

  it("accepts a file item and cleans up its file name", () => {
    const data = createItemSchema.parse({
      ...valid,
      type: "file",
      fileKey: " users/u/a.pdf ",
      fileName: "C:\\fakepath\\report.pdf",
    });

    expect(data).toMatchObject({ fileKey: "users/u/a.pdf", fileName: "report.pdf" });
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

describe("uploadRequestSchema", () => {
  const request = { type: "image", fileName: "logo.png", contentType: "image/png", size: 1024 };

  it("accepts an allowed file and cleans up its name", () => {
    expect(uploadRequestSchema.parse({ ...request, fileName: "dir/logo.png" })).toEqual({
      ...request,
      fileName: "logo.png",
    });
  });

  it("rejects text item types", () => {
    const result = uploadRequestSchema.safeParse({ ...request, type: "snippet" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["type"]);
  });

  it("rejects a blank file name", () => {
    const result = uploadRequestSchema.safeParse({ ...request, fileName: " / " });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({ message: "File name is required" });
  });

  it("applies the upload rules", () => {
    const result = uploadRequestSchema.safeParse({ ...request, size: 6 * 1024 * 1024 });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ["file"],
      message: "The file is too large. The limit is 5 MB.",
    });
  });

  it("requires a numeric size", () => {
    expect(uploadRequestSchema.safeParse({ ...request, size: "1024" }).success).toBe(false);
  });
});

describe("moveItemsSchema", () => {
  it("accepts item ids with a folder id or null, trimming the folder id", () => {
    expect(moveItemsSchema.parse({ itemIds: ["a"], folderId: " folder-1 " })).toEqual({
      itemIds: ["a"],
      folderId: "folder-1",
    });
    expect(moveItemsSchema.parse({ itemIds: ["a"], folderId: null }).folderId).toBeNull();
  });

  it("removes duplicate ids", () => {
    expect(moveItemsSchema.parse({ itemIds: ["a", "b", "a"], folderId: null }).itemIds).toEqual([
      "a",
      "b",
    ]);
  });

  it("rejects an empty list and too many ids", () => {
    const empty = moveItemsSchema.safeParse({ itemIds: [], folderId: null });
    expect(empty.error?.issues[0].message).toBe("Select at least one item");

    const ids = Array.from({ length: MOVE_ITEMS_LIMIT + 1 }, (_, index) => `item-${index}`);
    const tooMany = moveItemsSchema.safeParse({ itemIds: ids, folderId: null });
    expect(tooMany.error?.issues[0].message).toBe("You can move up to 100 items at once");
  });

  it("rejects non-string ids, a blank folder id and a missing folder id", () => {
    expect(moveItemsSchema.safeParse({ itemIds: [1], folderId: null }).success).toBe(false);
    expect(moveItemsSchema.safeParse({ itemIds: [""], folderId: null }).success).toBe(false);
    expect(moveItemsSchema.safeParse({ itemIds: ["a"], folderId: " " }).success).toBe(false);
    expect(moveItemsSchema.safeParse({ itemIds: ["a"] }).success).toBe(false);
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
