import { describe, expect, it } from "vitest";
import {
  CODE_EDITOR_MAX_HEIGHT,
  CODE_EDITOR_MIN_HEIGHT,
  getCodeEditorHeight,
  getEditorLineHeight,
  getMonacoLanguage,
} from "./code-editor";

describe("getMonacoLanguage", () => {
  it.each([
    ["typescript", "typescript"],
    ["TypeScript", "typescript"],
    ["  python  ", "python"],
    ["ts", "typescript"],
    ["tsx", "typescript"],
    ["js", "javascript"],
    ["bash", "shell"],
    ["sh", "shell"],
    ["yml", "yaml"],
    ["c#", "csharp"],
    ["postgres", "pgsql"],
  ])("maps %j to %s", (input, expected) => {
    expect(getMonacoLanguage(input)).toBe(expected);
  });

  it.each([null, undefined, "", "   "])("falls back to plaintext for %j", (input) => {
    expect(getMonacoLanguage(input)).toBe("plaintext");
  });

  it("falls back to plaintext for unknown languages", () => {
    expect(getMonacoLanguage("brainfuck")).toBe("plaintext");
  });
});

describe("getCodeEditorHeight", () => {
  it("uses the content height between the min and max", () => {
    expect(getCodeEditorHeight(200)).toBe(200);
  });

  it("rounds fractional heights up", () => {
    expect(getCodeEditorHeight(150.2)).toBe(151);
  });

  it("caps tall content at the max height", () => {
    expect(getCodeEditorHeight(5000)).toBe(CODE_EDITOR_MAX_HEIGHT);
  });

  it("keeps short content at the min height", () => {
    expect(getCodeEditorHeight(10)).toBe(CODE_EDITOR_MIN_HEIGHT);
  });

  it("uses the min height for invalid values", () => {
    expect(getCodeEditorHeight(Number.NaN)).toBe(CODE_EDITOR_MIN_HEIGHT);
  });
});

describe("getEditorLineHeight", () => {
  it("is 1.5x the font size, rounded", () => {
    expect(getEditorLineHeight(12)).toBe(18);
    expect(getEditorLineHeight(13)).toBe(20);
    expect(getEditorLineHeight(15)).toBe(23);
    expect(getEditorLineHeight(20)).toBe(30);
  });
});
