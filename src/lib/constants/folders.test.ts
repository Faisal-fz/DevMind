import { describe, expect, it } from "vitest";
import {
  FOLDER_COLOR_CLASSES,
  formatFolderCount,
  getFolderColorClasses,
  getFolderHref,
  isFolderColor,
  isFolderItemType,
} from "./folders";

describe("isFolderColor", () => {
  it("accepts palette colors", () => {
    expect(isFolderColor("blue")).toBe(true);
    expect(isFolderColor("gray")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isFolderColor("Blue")).toBe(false);
    expect(isFolderColor("#3b82f6")).toBe(false);
    expect(isFolderColor("")).toBe(false);
  });
});

describe("getFolderColorClasses", () => {
  it("returns the classes for a palette color", () => {
    expect(getFolderColorClasses("pink")).toBe(FOLDER_COLOR_CLASSES.pink);
  });

  it("falls back to gray for an unknown stored color", () => {
    expect(getFolderColorClasses("teal")).toBe(FOLDER_COLOR_CLASSES.gray);
  });
});

describe("isFolderItemType", () => {
  it("allows only files and images", () => {
    expect(isFolderItemType("file")).toBe(true);
    expect(isFolderItemType("image")).toBe(true);
    expect(isFolderItemType("snippet")).toBe(false);
    expect(isFolderItemType("link")).toBe(false);
  });
});

describe("getFolderHref", () => {
  it("links to the folder page", () => {
    expect(getFolderHref("folder-1")).toBe("/folders/folder-1");
  });
});

describe("formatFolderCount", () => {
  it("uses the singular for one item", () => {
    expect(formatFolderCount(1, "image")).toBe("1 image");
  });

  it("uses the plural otherwise", () => {
    expect(formatFolderCount(0, "file")).toBe("0 files");
    expect(formatFolderCount(3, "image")).toBe("3 images");
  });

  it("counts items of any type", () => {
    expect(formatFolderCount(1, "item")).toBe("1 item");
    expect(formatFolderCount(4, "item")).toBe("4 items");
  });
});
