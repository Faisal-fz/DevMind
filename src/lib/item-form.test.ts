import { describe, expect, it } from "vitest";
import { getItemFormPayload, getVisibleItemFields, type ItemFormValues } from "./item-form";

const values: ItemFormValues = {
  title: "Title",
  description: "Description",
  content: "const a = 1;",
  url: "https://example.com",
  language: "typescript",
  tags: "react, hooks ,,",
  folderId: "folder-1",
  collectionIds: ["collection-1"],
};

describe("getVisibleItemFields", () => {
  it.each([
    ["snippet", { content: values.content, language: values.language, url: undefined }],
    ["command", { content: values.content, language: values.language, url: undefined }],
    ["prompt", { content: values.content, language: undefined, url: undefined }],
    ["note", { content: values.content, language: undefined, url: undefined }],
    ["link", { content: undefined, language: undefined, url: values.url }],
    ["file", { content: undefined, language: undefined, url: undefined }],
    ["image", { content: undefined, language: undefined, url: undefined }],
  ])("keeps only the fields a %s shows", (typeName, expected) => {
    expect(getVisibleItemFields(typeName, values)).toEqual({
      title: "Title",
      tags: ["react", "hooks"],
      ...expected,
    });
  });
});

describe("getItemFormPayload", () => {
  it("adds the description and collections", () => {
    expect(getItemFormPayload("note", values)).toEqual({
      title: "Title",
      description: "Description",
      content: values.content,
      tags: ["react", "hooks"],
      collectionIds: ["collection-1"],
    });
  });

  it.each(["file", "image"])("sends the folder for a %s", (typeName) => {
    expect(getItemFormPayload(typeName, values).folderId).toBe("folder-1");
  });

  it("sends an empty folder, which takes the item out of its folder", () => {
    expect(getItemFormPayload("image", { ...values, folderId: "" }).folderId).toBe("");
  });

  it.each(["snippet", "prompt", "command", "note", "link"])(
    "leaves the folder out for a %s",
    (typeName) => {
      expect(getItemFormPayload(typeName, values).folderId).toBeUndefined();
    },
  );
});
