// A collection as server actions return it
export interface CollectionInfo {
  id: string;
  name: string;
  description: string | null;
  isFavorite: boolean;
}

export type CollectionField = "name" | "description";

export interface CollectionResult {
  success: boolean;
  data?: CollectionInfo;
  error?: string;
  fieldErrors?: Partial<Record<CollectionField, string>>;
}
