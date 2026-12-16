import { describe, expect, it } from "vitest";
import { searchPalette } from "./search-palette";
import type { SearchData } from "@/types/search";

const data: SearchData = {
  items: [
    { id: "i1", title: "Refactoring assistant prompt", typeName: "prompt", preview: "Refactor the code" },
    { id: "i2", title: "useAuth hook", typeName: "snippet", preview: "export function useAuth()" },
    { id: "i3", title: "Docker cleanup", typeName: "command", preview: "docker system prune" },
  ],
  collections: [
    { id: "c1", name: "React Patterns", itemCount: 3 },
    { id: "c2", name: "DevOps", itemCount: 1 },
  ],
};

describe("searchPalette", () => {
  it("returns everything in its original order for a blank query", () => {
    expect(searchPalette(data, "   ")).toEqual({
      items: data.items,
      collections: data.collections,
      collectionsFirst: false,
    });
  });

  it("limits each group, also for a blank query", () => {
    const result = searchPalette(data, "", 1);
    expect(result.items).toEqual([data.items[0]]);
    expect(result.collections).toEqual([data.collections[0]]);
  });

  it("matches part of a word, ignoring case", () => {
    const result = searchPalette(data, "AUTH");
    expect(result.items.map((item) => item.id)).toEqual(["i2"]);
    expect(result.collections).toEqual([]);
  });

  it("doesn't match letters scattered across the text", () => {
    expect(searchPalette(data, "usath").items).toEqual([]);
    expect(searchPalette(data, "dvps").collections).toEqual([]);
  });

  it("needs every word, in any order and across title, preview and type", () => {
    expect(searchPalette(data, "cleanup docker").items.map((item) => item.id)).toEqual(["i3"]);
    expect(searchPalette(data, "command prune").items.map((item) => item.id)).toEqual(["i3"]);
    expect(searchPalette(data, "patterns react").collections.map(({ id }) => id)).toEqual(["c1"]);
    expect(searchPalette(data, "docker react").items).toEqual([]);
  });

  it("ranks a title match above a preview match", () => {
    const items = [
      { id: "preview", title: "Cleanup", typeName: "command", preview: "docker system prune" },
      { id: "title", title: "Docker docs", typeName: "link", preview: null },
    ];
    const result = searchPalette({ items, collections: [] }, "docker");
    expect(result.items.map((item) => item.id)).toEqual(["title", "preview"]);
  });

  it("matches item previews and type names", () => {
    expect(searchPalette(data, "prune").items[0].id).toBe("i3");
    expect(searchPalette(data, "command").items[0].id).toBe("i3");
  });

  it("ranks the best match first and lists collections first when they match best", () => {
    const result = searchPalette(data, "react patt");
    expect(result.collections.map((collection) => collection.id)).toEqual(["c1"]);
    expect(result.collectionsFirst).toBe(true);
  });

  it("lists items first when an item matches best", () => {
    const result = searchPalette(data, "useauth");
    expect(result.items[0].id).toBe("i2");
    expect(result.collectionsFirst).toBe(false);
  });

  it("returns empty groups when nothing matches", () => {
    expect(searchPalette(data, "zzzz")).toEqual({ items: [], collections: [], collectionsFirst: false });
  });
});
