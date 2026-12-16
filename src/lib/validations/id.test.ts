import { describe, expect, it } from "vitest";
import { isValidId } from "./id";

describe("isValidId", () => {
  it("accepts a non-empty string", () => {
    expect(isValidId("item-1")).toBe(true);
  });

  it.each(["", null, undefined, 1, {}, ["item-1"]])("rejects %j", (id) => {
    expect(isValidId(id)).toBe(false);
  });
});
