"use client";

import { ChevronDown } from "lucide-react";
import type { FolderOption } from "@/types/folders";

interface FolderSelectProps {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
  // Selected folder id, "" for no folder
  value: string;
  onChange: (folderId: string) => void;
  // null while the folders are loading
  folders: FolderOption[] | null;
  // The item's current folder, listed even if loading the folders failed
  current?: FolderOption | null;
  disabled?: boolean;
}

const SELECT_CLASS =
  "h-8 w-full min-w-0 appearance-none rounded-lg border border-input bg-transparent py-1 pr-8 pl-2.5 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 [&>option]:bg-popover";

// Keeps the current folder in the list so the select never shows a value it has no option for
function withCurrent(folders: FolderOption[], current?: FolderOption | null): FolderOption[] {
  if (!current || folders.some((folder) => folder.id === current.id)) return folders;
  return [current, ...folders];
}

// Native select: "No folder" plus the user's folders
export default function FolderSelect({
  value,
  onChange,
  folders,
  current,
  disabled,
  ...props
}: FolderSelectProps) {
  const isLoading = folders === null;
  const options = withCurrent(folders ?? [], current);

  return (
    <div className="relative">
      <select
        {...props}
        className={SELECT_CLASS}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
      >
        <option value="">{isLoading ? "Loading folders..." : "No folder"}</option>
        {options.map((folder) => (
          <option key={folder.id} value={folder.id}>
            {folder.name}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
    </div>
  );
}
