import { describe, expect, it } from "vitest";
import {
  getPageHref,
  getPageLinks,
  getPageQuery,
  getTotalPages,
  parsePageParam,
} from "./pagination";

describe("parsePageParam", () => {
  it("reads positive whole numbers", () => {
    expect(parsePageParam("1")).toBe(1);
    expect(parsePageParam("12")).toBe(12);
  });

  it("uses the first value when the param is repeated", () => {
    expect(parsePageParam(["3", "5"])).toBe(3);
  });

  it.each([undefined, "", "0", "-2", "1.5", "abc", "2abc", " 2", "1e3", "99999999999999999999"])(
    "treats %j as page 1",
    (value) => {
      expect(parsePageParam(value)).toBe(1);
    },
  );
});

describe("getTotalPages", () => {
  it("rounds partial pages up", () => {
    expect(getTotalPages(21, 21)).toBe(1);
    expect(getTotalPages(22, 21)).toBe(2);
    expect(getTotalPages(63, 21)).toBe(3);
  });

  it("is at least 1 for an empty list", () => {
    expect(getTotalPages(0, 21)).toBe(1);
  });
});

describe("getPageQuery", () => {
  it("skips the earlier pages and takes one page", () => {
    expect(getPageQuery({ page: 1, perPage: 21 })).toEqual({ skip: 0, take: 21 });
    expect(getPageQuery({ page: 3, perPage: 21 })).toEqual({ skip: 42, take: 21 });
  });
});

describe("getPageHref", () => {
  it("leaves the query off for page 1", () => {
    expect(getPageHref("/items/snippets", 1)).toBe("/items/snippets");
  });

  it("adds ?page= for later pages", () => {
    expect(getPageHref("/collections/col-1", 4)).toBe("/collections/col-1?page=4");
  });
});

describe("getPageLinks", () => {
  it("lists every page when there are 7 or fewer", () => {
    expect(getPageLinks(1, 1)).toEqual([1]);
    expect(getPageLinks(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("collapses the end near the start", () => {
    expect(getPageLinks(1, 20)).toEqual([1, 2, 3, 4, 5, "ellipsis-end", 20]);
    expect(getPageLinks(4, 20)).toEqual([1, 2, 3, 4, 5, "ellipsis-end", 20]);
  });

  it("collapses both sides in the middle", () => {
    expect(getPageLinks(10, 20)).toEqual([1, "ellipsis-start", 9, 10, 11, "ellipsis-end", 20]);
  });

  it("collapses the start near the end", () => {
    expect(getPageLinks(17, 20)).toEqual([1, "ellipsis-start", 16, 17, 18, 19, 20]);
    expect(getPageLinks(20, 20)).toEqual([1, "ellipsis-start", 16, 17, 18, 19, 20]);
  });

  it("always includes the current page with 8 pages", () => {
    for (let page = 1; page <= 8; page += 1) {
      const links = getPageLinks(page, 8);
      expect(links).toContain(page);
      expect(links).toHaveLength(7);
    }
  });
});
