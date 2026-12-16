import { describe, expect, it } from "vitest";
import { formatCount, formatFileSize, formatLongDate } from "./format";

describe("formatFileSize", () => {
  it.each([
    [0, "0 B"],
    [1023, "1023 B"],
    [1024, "1.0 KB"],
    [1536, "1.5 KB"],
    [1024 * 1024 - 1, "1024.0 KB"],
    [1024 * 1024, "1.0 MB"],
    [5.25 * 1024 * 1024, "5.3 MB"],
  ])("formats %i bytes as %s", (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected);
  });
});

describe("formatLongDate", () => {
  it("formats dates and ISO strings the same way", () => {
    expect(formatLongDate(new Date("2026-12-16T10:00:00.000Z"))).toBe("December 16, 2026");
    expect(formatLongDate("2026-12-16T10:00:00.000Z")).toBe("December 16, 2026");
  });

  it("uses the UTC day whatever the local time zone", () => {
    expect(formatLongDate("2026-12-31T00:00:00.000Z")).toBe("December 31, 2026");
    expect(formatLongDate("2026-12-31T23:59:59.999Z")).toBe("December 31, 2026");
  });
});

describe("formatCount", () => {
  it("uses the singular for one", () => {
    expect(formatCount(1, "item")).toBe("1 item");
  });

  it("uses the plural otherwise", () => {
    expect(formatCount(0, "file")).toBe("0 files");
    expect(formatCount(3, "image")).toBe("3 images");
  });
});
