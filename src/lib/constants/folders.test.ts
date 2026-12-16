import { describe, expect, it } from "vitest";
import {
  FOLDER_COLOR_CLASSES,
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
