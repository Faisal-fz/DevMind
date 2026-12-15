import { describe, expect, it } from "vitest";
import { getMonacoLanguage } from "@/lib/code-editor";
import { LANGUAGE_OPTIONS, getLanguageOptions } from "./languages";

describe("LANGUAGE_OPTIONS", () => {
  it.each(LANGUAGE_OPTIONS.map((option) => [option.label, option.value]))(
    "highlights %s",
    (_label, value) => {
      expect(getMonacoLanguage(value)).not.toBe("plaintext");
    },
  );

  it("has no repeated values", () => {
    const values = LANGUAGE_OPTIONS.map((option) => option.value);
    expect(new Set(values).size).toBe(values.length);
  });
});

describe("getLanguageOptions", () => {
  it.each([undefined, null, "", "typescript"])("returns the standard options for %j", (current) => {
    expect(getLanguageOptions(current)).toBe(LANGUAGE_OPTIONS);
  });

  it.each(["ts", "TypeScript", "brainfuck"])("lists an earlier typed language first: %s", (current) => {
    const options = getLanguageOptions(current);
    expect(options[0]).toEqual({ value: current, label: current });
    expect(options.slice(1)).toEqual(LANGUAGE_OPTIONS);
  });
});
