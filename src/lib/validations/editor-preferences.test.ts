import { describe, expect, it } from "vitest";
import { DEFAULT_EDITOR_PREFERENCES } from "@/lib/constants/editor-preferences";
import { editorPreferencesSchema, parseEditorPreferences } from "./editor-preferences";

const valid = { fontSize: 16, tabSize: 4, wordWrap: false, minimap: true, theme: "monokai" };

describe("editorPreferencesSchema", () => {
  it("accepts a full set of valid preferences", () => {
    expect(editorPreferencesSchema.parse(valid)).toEqual(valid);
  });

  it.each([
    ["a font size not in the list", { fontSize: 17 }],
    ["a tab size not in the list", { tabSize: 3 }],
    ["an unknown theme", { theme: "solarized" }],
    ["a string font size", { fontSize: "16" }],
    ["a non-boolean word wrap", { wordWrap: "on" }],
    ["a missing minimap", { minimap: undefined }],
  ])("rejects %s", (_name, override) => {
    expect(editorPreferencesSchema.safeParse({ ...valid, ...override }).success).toBe(false);
  });

  it("rejects anything that isn't an object", () => {
    expect(editorPreferencesSchema.safeParse(null).success).toBe(false);
    expect(editorPreferencesSchema.safeParse("vs-dark").success).toBe(false);
  });

  it("drops unknown keys", () => {
    expect(editorPreferencesSchema.parse({ ...valid, extra: true })).toEqual(valid);
  });
});

describe("parseEditorPreferences", () => {
  it.each([null, undefined, "text", 42, []])("returns the defaults for %j", (stored) => {
    expect(parseEditorPreferences(stored)).toEqual(DEFAULT_EDITOR_PREFERENCES);
  });

  it("defaults to word wrap on, minimap off, vs-dark, 13px and 2 spaces", () => {
    expect(parseEditorPreferences(null)).toEqual({
      fontSize: 13,
      tabSize: 2,
      wordWrap: true,
      minimap: false,
      theme: "vs-dark",
    });
  });

  it("returns valid stored preferences unchanged", () => {
    expect(parseEditorPreferences(valid)).toEqual(valid);
  });

  it("replaces only the missing or invalid fields with defaults", () => {
    expect(parseEditorPreferences({ fontSize: 99, theme: "github-dark", minimap: "yes" })).toEqual({
      ...DEFAULT_EDITOR_PREFERENCES,
      theme: "github-dark",
    });
  });
});
