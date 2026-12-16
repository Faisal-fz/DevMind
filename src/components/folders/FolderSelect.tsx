"use client";

import NativeSelect from "@/components/shared/NativeSelect";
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
    <NativeSelect
      {...props}
      value={value}
      onChange={onChange}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
    >
      <option value="">{isLoading ? "Loading folders..." : "No folder"}</option>
      {options.map((folder) => (
        <option key={folder.id} value={folder.id}>
          {folder.name}
        </option>
      ))}
    </NativeSelect>
  );
}
