"use client";

import FolderSelect from "@/components/folders/FolderSelect";
import ItemFormField from "@/components/items/ItemFormField";
import type { FolderOptionsState } from "@/hooks/use-folder-options";
import type { FolderOption } from "@/types/folders";

interface ItemFolderFieldProps {
  // Selected folder id, "" for no folder
  value: string;
  onChange: (folderId: string) => void;
  // Loaded by the form, so switching between types doesn't load the folders again
  options: FolderOptionsState;
  // Listed even if loading the folders failed
  current?: FolderOption | null;
  error?: string;
  disabled?: boolean;
}

export default function ItemFolderField({
  value,
  onChange,
  options,
  current,
  error,
  disabled,
}: ItemFolderFieldProps) {
  return (
    <ItemFormField label="Folder" error={error} hint={options.error ?? undefined}>
      {(props) => (
        <FolderSelect
          {...props}
          value={value}
          onChange={onChange}
          folders={options.folders}
          current={current}
          disabled={disabled}
        />
      )}
    </ItemFormField>
  );
}
