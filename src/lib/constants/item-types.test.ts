import { describe, expect, it } from "vitest";
import {
  getItemTypeHref,
  getItemTypeLabel,
  getItemTypeNameFromSlug,
  getItemTypeOrder,
  getItemTypeSingularLabel,
  getItemTypeSlug,
  hasContentField,
  hasLanguageField,
  hasUrlField,
  isItemTypeName,
  isProItemType,
  isCodeItemType,
  isCreatableItemType,
  isMarkdownItemType,
} from "./item-types";

describe("editable field helpers", () => {
  it("gives content to the text types only", () => {
    for (const name of ["snippet", "prompt", "command", "note"]) {
      expect(hasContentField(name)).toBe(true);
    }
    for (const name of ["file", "image", "link", "custom"]) {
      expect(hasContentField(name)).toBe(false);
    }
  });

  it("gives language to snippets and commands only", () => {
    expect(hasLanguageField("snippet")).toBe(true);
    expect(hasLanguageField("command")).toBe(true);
    expect(hasLanguageField("prompt")).toBe(false);
    expect(hasLanguageField("note")).toBe(false);
    expect(hasLanguageField("link")).toBe(false);
  });

  it("gives a URL to links only", () => {
    expect(hasUrlField("link")).toBe(true);
    expect(hasUrlField("snippet")).toBe(false);
    expect(hasUrlField("file")).toBe(false);
  });

  it("uses the code editor for snippets and commands only", () => {
    expect(isCodeItemType("snippet")).toBe(true);
    expect(isCodeItemType("command")).toBe(true);
    for (const name of ["prompt", "note", "link", "file", "image", "custom"]) {
      expect(isCodeItemType(name)).toBe(false);
    }
  });

  it("uses the Markdown editor for prompts and notes only", () => {
    expect(isMarkdownItemType("prompt")).toBe(true);
    expect(isMarkdownItemType("note")).toBe(true);
    for (const name of ["snippet", "command", "link", "file", "image", "custom"]) {
      expect(isMarkdownItemType(name)).toBe(false);
    }
  });
});

describe("item type helpers", () => {
  it("flags only file and image as Pro types", () => {
    expect(isProItemType("file")).toBe(true);
    expect(isProItemType("image")).toBe(true);
    expect(isProItemType("snippet")).toBe(false);
  });

  it("recognises system type names", () => {
    expect(isItemTypeName("link")).toBe(true);
    expect(isItemTypeName("video")).toBe(false);
  });

  it("orders system types first and unknown types last", () => {
    expect(getItemTypeOrder("snippet")).toBe(0);
    expect(getItemTypeOrder("link")).toBe(6);
    expect(getItemTypeOrder("custom")).toBe(7);
  });

  it("builds slugs, hrefs and labels", () => {
    expect(getItemTypeSlug("prompt")).toBe("prompts");
    expect(getItemTypeHref("command")).toBe("/items/commands");
    expect(getItemTypeLabel("note")).toBe("Notes");
    expect(getItemTypeSingularLabel("snippet")).toBe("Snippet");
  });

  it("allows creating text and link types but not files or images", () => {
    for (const name of ["snippet", "prompt", "command", "note", "link"]) {
      expect(isCreatableItemType(name)).toBe(true);
    }
    for (const name of ["file", "image", "custom"]) {
      expect(isCreatableItemType(name)).toBe(false);
    }
  });
});

describe("getItemTypeNameFromSlug", () => {
  it("maps a plural slug back to its type", () => {
    expect(getItemTypeNameFromSlug("snippets")).toBe("snippet");
  });

  it("returns null for unknown or non-plural slugs", () => {
    expect(getItemTypeNameFromSlug("snippet")).toBeNull();
    expect(getItemTypeNameFromSlug("videos")).toBeNull();
    expect(getItemTypeNameFromSlug("")).toBeNull();
  });

  it("ignores inherited object keys", () => {
    expect(getItemTypeNameFromSlug("constructors")).toBeNull();
    expect(getItemTypeNameFromSlug("toStrings")).toBeNull();
  });
});
