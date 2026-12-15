import { describe, expect, it } from "vitest";
import { parseSuggestedTags } from "./tags";

describe("parseSuggestedTags", () => {
  it("accepts an object with tags or a bare array", () => {
    expect(parseSuggestedTags('{"tags": ["react", "hooks"]}')).toEqual(["react", "hooks"]);
    expect(parseSuggestedTags('["react", "hooks"]')).toEqual(["react", "hooks"]);
  });

  it("lowercases tags and cleans hashes, spaces and commas", () => {
    expect(parseSuggestedTags('["#React Hooks", " State, Effects ", "C#"]')).toEqual([
      "react-hooks",
      "state-effects",
      "c#",
    ]);
  });

  it("removes duplicates, blank tags and tags that are too long", () => {
    const tags = ["React", "react", " ", "#", "a".repeat(51), "a".repeat(50)];

    expect(parseSuggestedTags(JSON.stringify({ tags }))).toEqual(["react", "a".repeat(50)]);
  });

  it("keeps at most 5 tags", () => {
    expect(parseSuggestedTags('["a", "b", "c", "d", "e", "f"]')).toEqual(["a", "b", "c", "d", "e"]);
  });

  it.each(["", '{"tags": ["rea', "null", "{}", '{"tags": "react"}', '{"tags": [1, 2]}'])(
    "returns nothing for an unusable answer: %s",
    (text) => {
      expect(parseSuggestedTags(text)).toEqual([]);
    },
  );
});
