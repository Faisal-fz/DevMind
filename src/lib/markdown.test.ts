import { describe, expect, it } from "vitest";
import { transformMarkdownUrl } from "./markdown";

describe("transformMarkdownUrl", () => {
  it("keeps http(s) and mailto URLs", () => {
    expect(transformMarkdownUrl("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(transformMarkdownUrl("http://example.com")).toBe("http://example.com");
    expect(transformMarkdownUrl("mailto:dev@example.com")).toBe("mailto:dev@example.com");
  });

  it("drops unsafe schemes", () => {
    expect(transformMarkdownUrl("javascript:alert(1)")).toBeNull();
    expect(transformMarkdownUrl("JavaScript:alert(1)")).toBeNull();
    expect(transformMarkdownUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(transformMarkdownUrl("vbscript:msgbox(1)")).toBeNull();
  });

  it("drops relative and malformed URLs", () => {
    expect(transformMarkdownUrl("/dashboard")).toBeNull();
    expect(transformMarkdownUrl("#heading")).toBeNull();
    expect(transformMarkdownUrl("not a url")).toBeNull();
    expect(transformMarkdownUrl("")).toBeNull();
  });
});
