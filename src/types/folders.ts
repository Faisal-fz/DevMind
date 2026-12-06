// A folder as server actions return it
export interface FolderInfo {
  id: string;
  name: string;
  color: string;
  isFavorite: boolean;
}

// A folder as the folder picker and the item drawer show it
export type FolderOption = Pick<FolderInfo, "id" | "name" | "color">;

export interface FolderOptionsResult {
  success: boolean;
  data?: FolderOption[];
  error?: string;
}

export type FolderField = "name" | "color";

export interface FolderResult {
  success: boolean;
  data?: FolderInfo;
  error?: string;
  fieldErrors?: Partial<Record<FolderField, string>>;
}

export interface DeleteFolderResult {
  success: boolean;
  // deletedItems is 0 unless the folder was deleted together with its items
  data?: { id: string; deletedItems: number };
  error?: string;
}
