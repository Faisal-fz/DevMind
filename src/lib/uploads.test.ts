import { describe, expect, it } from "vitest";
import {
  buildContentDisposition,
  buildFileKey,
  getAllowedExtensions,
  getFileExtension,
  getItemFileUrl,
  getMaxUploadSize,
  getUploadAccept,
  isUploadItemType,
  isUserFileKey,
  resolveUploadContentType,
  sanitizeFileName,
  validateUpload,
} from "./uploads";

const MB = 1024 * 1024;

describe("isUploadItemType", () => {
  it("is true only for file and image", () => {
    expect(isUploadItemType("file")).toBe(true);
    expect(isUploadItemType("image")).toBe(true);
    expect(isUploadItemType("snippet")).toBe(false);
    expect(isUploadItemType("link")).toBe(false);
  });
});

describe("upload limits", () => {
  it("allows 5 MB images and 10 MB files", () => {
    expect(getMaxUploadSize("image")).toBe(5 * MB);
    expect(getMaxUploadSize("file")).toBe(10 * MB);
  });

  it("lists the allowed extensions per type", () => {
    expect(getAllowedExtensions("image")).toEqual(["png", "jpg", "jpeg", "gif", "webp", "svg"]);
    expect(getAllowedExtensions("file")).toEqual([
      "pdf", "txt", "md", "json", "yaml", "yml", "xml", "csv", "toml", "ini",
    ]);
  });

  it("builds an accept value with extensions and unique MIME types", () => {
    const accept = getUploadAccept("image").split(",");

    expect(accept).toContain(".jpeg");
    expect(accept).toContain("image/svg+xml");
    expect(accept.filter((value) => value === "image/jpeg")).toHaveLength(1);
  });
});

describe("getFileExtension", () => {
  it("returns the lowercase extension without the dot", () => {
    expect(getFileExtension("Photo.JPG")).toBe("jpg");
    expect(getFileExtension("archive.tar.yml")).toBe("yml");
  });

  it("returns an empty string when there is no extension", () => {
    expect(getFileExtension("README")).toBe("");
    expect(getFileExtension(".env")).toBe("");
    expect(getFileExtension("trailing.")).toBe("");
  });
});

describe("resolveUploadContentType", () => {
  it("keeps the browser's type when it's allowed for the extension", () => {
    expect(resolveUploadContentType("file", "config.yaml", "text/yaml")).toBe("text/yaml");
  });

  it("falls back to the standard type for empty or unknown browser types", () => {
    expect(resolveUploadContentType("file", "notes.md", "")).toBe("text/markdown");
    expect(resolveUploadContentType("file", "app.toml", "application/octet-stream")).toBe(
      "application/toml",
    );
    expect(resolveUploadContentType("file", "settings.ini", "")).toBe("text/plain");
  });

  it("returns null for extensions the type doesn't allow", () => {
    expect(resolveUploadContentType("image", "doc.pdf", "application/pdf")).toBeNull();
    expect(resolveUploadContentType("file", "script.exe", "")).toBeNull();
  });
});

describe("validateUpload", () => {
  const image = { fileName: "logo.png", contentType: "image/png", size: 1024 };

  it("accepts an allowed file", () => {
    expect(validateUpload("image", image)).toBeNull();
    expect(validateUpload("image", { ...image, size: 5 * MB })).toBeNull();
    expect(
      validateUpload("file", { fileName: "data.yml", contentType: "application/x-yaml", size: 1 }),
    ).toBeNull();
  });

  it("rejects extensions the type doesn't allow", () => {
    expect(validateUpload("image", { ...image, fileName: "doc.pdf" })).toBe(
      "This file type isn't allowed. Use .png, .jpg, .jpeg, .gif, .webp, .svg.",
    );
    expect(validateUpload("file", { ...image, fileName: "noextension" })).toMatch(/isn't allowed/);
  });

  it("doesn't treat inherited object keys as extensions", () => {
    expect(validateUpload("file", { ...image, fileName: "x.constructor" })).toMatch(/isn't allowed/);
  });

  it("rejects a MIME type that doesn't match the extension", () => {
    expect(validateUpload("image", { ...image, contentType: "image/jpeg" })).toBe(
      "The file's type doesn't match its extension.",
    );
    expect(validateUpload("image", { ...image, fileName: "a.svg", contentType: "text/html" })).toBe(
      "The file's type doesn't match its extension.",
    );
  });

  it("rejects empty and oversized files", () => {
    expect(validateUpload("image", { ...image, size: 0 })).toBe("The file is empty.");
    expect(validateUpload("image", { ...image, size: 1.5 })).toBe("The file is empty.");
    expect(validateUpload("image", { ...image, size: 5 * MB + 1 })).toBe(
      "The file is too large. The limit is 5 MB.",
    );
    expect(
      validateUpload("file", { fileName: "a.pdf", contentType: "application/pdf", size: 10 * MB + 1 }),
    ).toBe("The file is too large. The limit is 10 MB.");
  });
});

describe("sanitizeFileName", () => {
  it("drops path parts and control characters", () => {
    expect(sanitizeFileName("C:\\fakepath\\report.pdf")).toBe("report.pdf");
    expect(sanitizeFileName("../../etc/passwd.txt")).toBe("passwd.txt");
    expect(sanitizeFileName(" bad\u0000\nname.md ")).toBe("badname.md");
  });

  it("shortens long names but keeps the extension", () => {
    const name = sanitizeFileName(`${"a".repeat(300)}.json`);

    expect(name).toHaveLength(200);
    expect(name.endsWith(".json")).toBe(true);
  });
});

describe("file keys", () => {
  it("builds a key in the user's folder with the file's extension", () => {
    expect(buildFileKey("user-1", "Logo.PNG", "abc-123")).toBe("users/user-1/abc-123.png");
  });

  it("accepts only plain keys directly in the user's folder", () => {
    expect(isUserFileKey("user-1", "users/user-1/abc-123.png")).toBe(true);
    expect(isUserFileKey("user-1", "users/user-2/abc-123.png")).toBe(false);
    expect(isUserFileKey("user-1", "users/user-10/abc.png")).toBe(false);
    expect(isUserFileKey("user-1", "users/user-1/../user-2/abc.png")).toBe(false);
    expect(isUserFileKey("user-1", "users/user-1/nested/abc.png")).toBe(false);
    expect(isUserFileKey("user-1", "users/user-1/noextension")).toBe(false);
  });
});

describe("getItemFileUrl", () => {
  it("points at the proxy route, with an optional download flag", () => {
    expect(getItemFileUrl("item-1")).toBe("/api/files/item-1");
    expect(getItemFileUrl("item-1", { download: true })).toBe("/api/files/item-1?download=1");
  });
});

describe("buildContentDisposition", () => {
  it("includes a plain and a UTF-8 file name", () => {
    expect(buildContentDisposition("attachment", "report.pdf")).toBe(
      "attachment; filename=\"report.pdf\"; filename*=UTF-8''report.pdf",
    );
  });

  it("replaces quotes and non-ASCII characters in the plain name", () => {
    expect(buildContentDisposition("inline", 'café "v2".png')).toBe(
      "inline; filename=\"caf_ _v2_.png\"; filename*=UTF-8''caf%C3%A9%20%22v2%22.png",
    );
  });

  it("percent-encodes characters encodeURIComponent leaves alone", () => {
    expect(buildContentDisposition("attachment", "it's (1).txt")).toContain(
      "filename*=UTF-8''it%27s%20%281%29.txt",
    );
  });
});
