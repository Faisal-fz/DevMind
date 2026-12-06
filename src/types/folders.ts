// A folder as server actions return it
export interface FolderInfo {
  id: string;
  name: string;
  color: string;
  isFavorite: boolean;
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
  data?: { id: string };
  error?: string;
}
