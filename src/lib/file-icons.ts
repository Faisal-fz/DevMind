import {
  File,
  FileBraces,
  FileCode,
  FileCog,
  FileSpreadsheet,
  FileText,
  type LucideIcon,
} from "lucide-react";
import { getFileExtension } from "@/lib/uploads";

export type FileIconKind = "text" | "json" | "code" | "spreadsheet" | "config" | "generic";

export const FILE_ICONS: Record<FileIconKind, LucideIcon> = {
  text: FileText,
  json: FileBraces,
  code: FileCode,
  spreadsheet: FileSpreadsheet,
  config: FileCog,
  generic: File,
};

const EXTENSION_ICON_KINDS: Record<string, FileIconKind> = {
  pdf: "text",
  txt: "text",
  md: "text",
  json: "json",
  xml: "code",
  csv: "spreadsheet",
  yaml: "config",
  yml: "config",
  toml: "config",
  ini: "config",
};

// Icon kind for a file row by its extension; unknown or missing extensions get the plain file icon
export function getFileIconKind(fileName: string | null): FileIconKind {
  if (!fileName) return "generic";
  const extension = getFileExtension(fileName);
  return Object.hasOwn(EXTENSION_ICON_KINDS, extension) ? EXTENSION_ICON_KINDS[extension] : "generic";
}
