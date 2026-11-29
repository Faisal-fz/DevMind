import { describe, expect, it } from "vitest";
import {
  getItemTypeHref,
  getItemTypeLabel,
  getItemTypeNameFromSlug,
  getItemTypeOrder,
  getItemTypeSlug,
  isItemTypeName,
  isProItemType,
} from "./item-types";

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
