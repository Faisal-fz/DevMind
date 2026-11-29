import { describe, expect, it } from "vitest";
import { isSafeHttpUrl } from "./url";

describe("isSafeHttpUrl", () => {
  it.each(["https://nextjs.org/docs", "http://localhost:3000/path?q=1"])("allows %s", (url) => {
    expect(isSafeHttpUrl(url)).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "ftp://example.com/file",
    "mailto:someone@example.com",
  ])("rejects the non-http scheme in %s", (url) => {
    expect(isSafeHttpUrl(url)).toBe(false);
  });

  it.each(["", "not a url", "/relative/path", "example.com"])("rejects %j", (value) => {
    expect(isSafeHttpUrl(value)).toBe(false);
  });
});
