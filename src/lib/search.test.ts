import { describe, expect, it } from "vitest";
import { SEARCH_PREVIEW_LENGTH, toSearchPreview } from "./search";

describe("toSearchPreview", () => {
  it("returns null for missing or blank text", () => {
    expect(toSearchPreview(null)).toBeNull();
    expect(toSearchPreview("")).toBeNull();
    expect(toSearchPreview(" \n\t ")).toBeNull();
  });

  it("collapses whitespace and line breaks into single spaces", () => {
    expect(toSearchPreview("  git reset\n\n  --hard\tHEAD~1 ")).toBe("git reset --hard HEAD~1");
  });

  it("keeps text at the limit unchanged", () => {
    const text = "a".repeat(SEARCH_PREVIEW_LENGTH);
    expect(toSearchPreview(text)).toBe(text);
  });

  it("cuts longer text to the limit with an ellipsis", () => {
    const preview = toSearchPreview("a".repeat(SEARCH_PREVIEW_LENGTH + 50));
    expect(preview).toHaveLength(SEARCH_PREVIEW_LENGTH);
    expect(preview?.endsWith("…")).toBe(true);
  });

  it("does not leave a space before the ellipsis", () => {
    expect(toSearchPreview("hello world again", 7)).toBe("hello…");
  });
});
