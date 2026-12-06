// Preset folder colors, in picker order. The key is what's stored in Folder.color.
export const FOLDER_COLORS = [
  "gray",
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
] as const;

export type FolderColor = (typeof FOLDER_COLORS)[number];

export const DEFAULT_FOLDER_COLOR: FolderColor = "gray";

export const FOLDER_NAME_MAX_LENGTH = 50;

interface FolderColorClasses {
  // Folder icon
  text: string;
  // Color swatch in the picker
  swatch: string;
  // Tinted background behind the icon when a folder has no cover image
  tint: string;
}

// Full class names so Tailwind can see them
export const FOLDER_COLOR_CLASSES: Record<FolderColor, FolderColorClasses> = {
  gray: { text: "text-zinc-400", swatch: "bg-zinc-400", tint: "bg-zinc-400/10" },
  red: { text: "text-red-400", swatch: "bg-red-400", tint: "bg-red-400/10" },
  orange: { text: "text-orange-400", swatch: "bg-orange-400", tint: "bg-orange-400/10" },
  yellow: { text: "text-yellow-400", swatch: "bg-yellow-400", tint: "bg-yellow-400/10" },
  green: { text: "text-green-400", swatch: "bg-green-400", tint: "bg-green-400/10" },
  blue: { text: "text-blue-400", swatch: "bg-blue-400", tint: "bg-blue-400/10" },
  purple: { text: "text-purple-400", swatch: "bg-purple-400", tint: "bg-purple-400/10" },
  pink: { text: "text-pink-400", swatch: "bg-pink-400", tint: "bg-pink-400/10" },
};

export function isFolderColor(value: string): value is FolderColor {
  return (FOLDER_COLORS as readonly string[]).includes(value);
}

// Classes for a stored color; anything outside the palette falls back to gray
export function getFolderColorClasses(color: string): FolderColorClasses {
  return FOLDER_COLOR_CLASSES[isFolderColor(color) ? color : DEFAULT_FOLDER_COLOR];
}

// Item types that can be put in a folder
export const FOLDER_ITEM_TYPES = ["image", "file"] as const;

export type FolderItemType = (typeof FOLDER_ITEM_TYPES)[number];

export function isFolderItemType(name: string): name is FolderItemType {
  return (FOLDER_ITEM_TYPES as readonly string[]).includes(name);
}

export function getFolderHref(folderId: string): string {
  return `/folders/${folderId}`;
}

// "1 image", "3 files", "2 items"
export function formatFolderCount(count: number, typeName: "image" | "file" | "item"): string {
  return `${count} ${typeName}${count === 1 ? "" : "s"}`;
}
