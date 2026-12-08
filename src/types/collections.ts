// A collection as server actions return it
export interface CollectionInfo {
  id: string;
  name: string;
  description: string | null;
  isFavorite: boolean;
}

// A collection as the item forms' collection picker lists it
export type CollectionOption = Pick<CollectionInfo, "id" | "name">;

export interface CollectionOptionsResult {
  success: boolean;
  data?: CollectionOption[];
  error?: string;
}

export type CollectionField = "name" | "description";

export interface CollectionResult {
  success: boolean;
  data?: CollectionInfo;
  error?: string;
  fieldErrors?: Partial<Record<CollectionField, string>>;
}

export interface DeleteCollectionResult {
  success: boolean;
  data?: { id: string };
  error?: string;
}
