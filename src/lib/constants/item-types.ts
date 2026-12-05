import {
  Code,
  File,
  Image,
  Link,
  Sparkles,
  StickyNote,
  Terminal,
  type LucideIcon,
} from "lucide-react";

export const ITEM_TYPE_ICONS = {
  snippet: Code,
  prompt: Sparkles,
  command: Terminal,
  note: StickyNote,
  file: File,
  image: Image,
  link: Link,
} as const satisfies Record<string, LucideIcon>;

export type ItemTypeName = keyof typeof ITEM_TYPE_ICONS;

export const ITEM_TYPE_TEXT_COLORS: Record<ItemTypeName, string> = {
  snippet: "text-snippet",
  prompt: "text-prompt",
  command: "text-command",
  note: "text-note",
  file: "text-file",
  image: "text-image",
  link: "text-link",
};

export const ITEM_TYPE_BORDER_COLORS: Record<ItemTypeName, string> = {
  snippet: "border-l-snippet",
  prompt: "border-l-prompt",
  command: "border-l-command",
  note: "border-l-note",
  file: "border-l-file",
  image: "border-l-image",
  link: "border-l-link",
};

export const ITEM_TYPE_BG_COLORS: Record<ItemTypeName, string> = {
  snippet: "bg-snippet/10",
  prompt: "bg-prompt/10",
  command: "bg-command/10",
  note: "bg-note/10",
  file: "bg-file/10",
  image: "bg-image/10",
  link: "bg-link/10",
};

export const ITEM_TYPE_DOT_COLORS: Record<ItemTypeName, string> = {
  snippet: "bg-snippet",
  prompt: "bg-prompt",
  command: "bg-command",
  note: "bg-note",
  file: "bg-file",
  image: "bg-image",
  link: "bg-link",
};

const ITEM_TYPE_ORDER = Object.keys(ITEM_TYPE_ICONS);

const PRO_ITEM_TYPES: readonly string[] = ["file", "image"];

export function isProItemType(name: string): boolean {
  return PRO_ITEM_TYPES.includes(name);
}

// Which type-specific fields an item of each type can edit
const CONTENT_ITEM_TYPES: readonly string[] = ["snippet", "prompt", "command", "note"];
const LANGUAGE_ITEM_TYPES: readonly string[] = ["snippet", "command"];
const URL_ITEM_TYPES: readonly string[] = ["link"];

export function hasContentField(name: string): boolean {
  return CONTENT_ITEM_TYPES.includes(name);
}

export function hasLanguageField(name: string): boolean {
  return LANGUAGE_ITEM_TYPES.includes(name);
}

export function hasUrlField(name: string): boolean {
  return URL_ITEM_TYPES.includes(name);
}

// Code types show their content in the Monaco code editor instead of a plain textarea
const CODE_EDITOR_ITEM_TYPES: readonly string[] = ["snippet", "command"];

export function isCodeItemType(name: string): boolean {
  return CODE_EDITOR_ITEM_TYPES.includes(name);
}

// Markdown types show their content in the Write/Preview Markdown editor
const MARKDOWN_EDITOR_ITEM_TYPES: readonly string[] = ["prompt", "note"];

export function isMarkdownItemType(name: string): boolean {
  return MARKDOWN_EDITOR_ITEM_TYPES.includes(name);
}

// Types that can be created from the New Item dialog, in selector order
export const CREATABLE_ITEM_TYPES = [
  "snippet",
  "prompt",
  "command",
  "note",
  "file",
  "image",
  "link",
] as const;

export type CreatableItemType = (typeof CREATABLE_ITEM_TYPES)[number];

export function isCreatableItemType(name: string): name is CreatableItemType {
  return (CREATABLE_ITEM_TYPES as readonly string[]).includes(name);
}

export function isItemTypeName(name: string): name is ItemTypeName {
  return name in ITEM_TYPE_ICONS;
}

// Types not in the system list sort after the system types.
export function getItemTypeOrder(name: string): number {
  const index = ITEM_TYPE_ORDER.indexOf(name);
  return index === -1 ? ITEM_TYPE_ORDER.length : index;
}

export function getItemTypeSlug(name: string): string {
  return `${name}s`;
}

export function getItemTypeHref(name: string): string {
  return `/items/${getItemTypeSlug(name)}`;
}

// Maps a route slug like "snippets" back to its system type name, or null if unknown.
export function getItemTypeNameFromSlug(slug: string): ItemTypeName | null {
  if (!slug.endsWith("s")) return null;
  const name = slug.slice(0, -1);
  return Object.hasOwn(ITEM_TYPE_ICONS, name) ? (name as ItemTypeName) : null;
}

export function getItemTypeLabel(name: string): string {
  return `${getItemTypeSingularLabel(name)}s`;
}

// "snippet" -> "Snippet", e.g. for "New Snippet"
export function getItemTypeSingularLabel(name: string): string {
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}
