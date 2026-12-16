import { describe, expect, it } from "vitest";
import { getSearchShortcutLabel, isApplePlatform } from "./platform";

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/140.0.0.0";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0";
const LINUX = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0.0.0";

describe("isApplePlatform", () => {
  it.each([MAC, IPHONE])("is true for %s", (userAgent) => {
    expect(isApplePlatform(userAgent)).toBe(true);
  });

  it.each([WINDOWS, LINUX, ""])("is false for '%s'", (userAgent) => {
    expect(isApplePlatform(userAgent)).toBe(false);
  });
});

describe("getSearchShortcutLabel", () => {
  it("uses the Command key on Apple devices", () => {
    expect(getSearchShortcutLabel(MAC)).toBe("⌘K");
  });

  it("uses Ctrl everywhere else", () => {
    expect(getSearchShortcutLabel(WINDOWS)).toBe("Ctrl K");
    expect(getSearchShortcutLabel(LINUX)).toBe("Ctrl K");
  });
});
