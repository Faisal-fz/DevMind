import { describe, expect, it } from "vitest";
import { getFileIconKind } from "./file-icons";

describe("getFileIconKind", () => {
  it.each([
    ["report.pdf", "text"],
    ["notes.txt", "text"],
    ["README.md", "text"],
    ["package.json", "json"],
    ["feed.xml", "code"],
    ["data.csv", "spreadsheet"],
    ["config.yaml", "config"],
    ["config.yml", "config"],
    ["Cargo.toml", "config"],
    ["settings.ini", "config"],
  ])("maps %s to %s", (fileName, kind) => {
    expect(getFileIconKind(fileName)).toBe(kind);
  });

  it("ignores the extension's case", () => {
    expect(getFileIconKind("DATA.CSV")).toBe("spreadsheet");
  });

  it("falls back to the generic icon", () => {
    expect(getFileIconKind("archive.zip")).toBe("generic");
    expect(getFileIconKind("Makefile")).toBe("generic");
    expect(getFileIconKind("proto.constructor")).toBe("generic");
    expect(getFileIconKind(null)).toBe("generic");
    expect(getFileIconKind("")).toBe("generic");
  });
});
