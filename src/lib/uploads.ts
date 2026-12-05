// Upload rules for the file and image item types, shared by the browser and the server

export const UPLOAD_ITEM_TYPES = ["file", "image"] as const;

export type UploadItemType = (typeof UPLOAD_ITEM_TYPES)[number];

const MB = 1024 * 1024;

interface UploadRule {
  maxSize: number;
  // Allowed MIME types per extension; the first one is used when the browser reports none
  mimeTypes: Record<string, readonly string[]>;
}

const UPLOAD_RULES: Record<UploadItemType, UploadRule> = {
  image: {
    maxSize: 5 * MB,
    mimeTypes: {
      png: ["image/png"],
      jpg: ["image/jpeg"],
      jpeg: ["image/jpeg"],
      gif: ["image/gif"],
      webp: ["image/webp"],
      svg: ["image/svg+xml"],
    },
  },
  file: {
    maxSize: 10 * MB,
    mimeTypes: {
      pdf: ["application/pdf"],
      txt: ["text/plain"],
      md: ["text/markdown"],
      json: ["application/json"],
      yaml: ["application/x-yaml", "text/yaml"],
      yml: ["application/x-yaml", "text/yaml"],
      xml: ["application/xml", "text/xml"],
      csv: ["text/csv"],
      toml: ["application/toml"],
      ini: ["text/plain"],
    },
  },
};

// Longest file name we keep; longer names are shortened, keeping the extension
const MAX_FILE_NAME_LENGTH = 200;

export interface UploadFileInfo {
  fileName: string;
  contentType: string;
  size: number;
}

export function isUploadItemType(name: string): name is UploadItemType {
  return (UPLOAD_ITEM_TYPES as readonly string[]).includes(name);
}

export function getMaxUploadSize(type: UploadItemType): number {
  return UPLOAD_RULES[type].maxSize;
}

export function getAllowedExtensions(type: UploadItemType): string[] {
  return Object.keys(UPLOAD_RULES[type].mimeTypes);
}

// Value for a file input's accept attribute, e.g. ".png,.jpg,image/png,image/jpeg"
export function getUploadAccept(type: UploadItemType): string {
  const { mimeTypes } = UPLOAD_RULES[type];
  const extensions = Object.keys(mimeTypes).map((extension) => `.${extension}`);
  return [...new Set([...extensions, ...Object.values(mimeTypes).flat()])].join(",");
}

// Lowercase extension without the dot, or "" when there is none
export function getFileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  if (dot <= 0 || dot === fileName.length - 1) return "";
  return fileName.slice(dot + 1).toLowerCase();
}

// Browsers often report "" or a non-standard type for .md, .yaml, .toml and .ini files.
// Keeps the browser's type when it's allowed for the extension, otherwise uses the standard one.
export function resolveUploadContentType(
  type: UploadItemType,
  fileName: string,
  browserType: string,
): string | null {
  const allowed = UPLOAD_RULES[type].mimeTypes[getFileExtension(fileName)];
  if (!allowed) return null;
  return allowed.includes(browserType) ? browserType : allowed[0];
}

// Returns a user-facing error, or null when the file is allowed
export function validateUpload(type: UploadItemType, file: UploadFileInfo): string | null {
  const { maxSize, mimeTypes } = UPLOAD_RULES[type];
  const extension = getFileExtension(file.fileName);
  const allowed = Object.hasOwn(mimeTypes, extension) ? mimeTypes[extension] : undefined;

  if (!allowed) {
    const list = getAllowedExtensions(type).map((ext) => `.${ext}`).join(", ");
    return `This file type isn't allowed. Use ${list}.`;
  }
  if (!allowed.includes(file.contentType)) return "The file's type doesn't match its extension.";
  if (!Number.isInteger(file.size) || file.size <= 0) return "The file is empty.";
  if (file.size > maxSize) return `The file is too large. The limit is ${maxSize / MB} MB.`;
  return null;
}

// Strips path parts and control characters, and keeps names to a sensible length
export function sanitizeFileName(fileName: string): string {
  const baseName = fileName.split(/[\\/]/).pop() ?? "";
  const cleaned = baseName.replace(/\p{Cc}/gu, "").trim();
  if (cleaned.length <= MAX_FILE_NAME_LENGTH) return cleaned;

  const extension = getFileExtension(cleaned);
  const suffix = extension ? `.${extension}` : "";
  return `${cleaned.slice(0, MAX_FILE_NAME_LENGTH - suffix.length)}${suffix}`;
}

// Content-Disposition with an ASCII fallback name plus the UTF-8 name (RFC 6266 / 5987)
export function buildContentDisposition(
  disposition: "inline" | "attachment",
  fileName: string,
): string {
  const asciiName = fileName.replace(/[^\x20-\x7e]|["\\]/g, "_");
  const encodedName = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodedName}`;
}

// The auth-checked proxy route that serves an item's file
export function getItemFileUrl(itemId: string, options: { download?: boolean } = {}): string {
  const path = `/api/files/${encodeURIComponent(itemId)}`;
  return options.download ? `${path}?download=1` : path;
}

const FILE_KEY_PREFIX = "users";

// R2 object key: users/<userId>/<random id>.<ext>. The original name is stored on the item.
export function buildFileKey(userId: string, fileName: string, id: string): string {
  return `${FILE_KEY_PREFIX}/${userId}/${id}.${getFileExtension(fileName)}`;
}

// A key only counts as the user's if it's directly in their folder, with no path tricks
export function isUserFileKey(userId: string, key: string): boolean {
  const prefix = `${FILE_KEY_PREFIX}/${userId}/`;
  if (!key.startsWith(prefix)) return false;
  return /^[A-Za-z0-9-]+\.[a-z0-9]+$/.test(key.slice(prefix.length));
}
