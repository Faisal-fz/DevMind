import type { ItemDetail } from "@/lib/db/items";

// ItemDetail as it arrives over JSON from GET /api/items/[id], with dates as ISO strings.
export type ItemDetailData = Omit<ItemDetail, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
};

export type UpdateItemField =
  | "title"
  | "description"
  | "content"
  | "url"
  | "language"
  | "tags"
  | "folderId"
  | "collectionIds";

export interface UpdateItemResult {
  success: boolean;
  data?: ItemDetailData;
  error?: string;
  fieldErrors?: Partial<Record<UpdateItemField, string>>;
}

export type CreateItemField = UpdateItemField | "type" | "file";

export interface CreateItemResult {
  success: boolean;
  data?: ItemDetailData;
  error?: string;
  fieldErrors?: Partial<Record<CreateItemField, string>>;
  // A free-tier limit blocked this (item count or a Pro-only type); the UI offers an upgrade
  upgradeRequired?: boolean;
}

export interface MoveItemsResult {
  success: boolean;
  data?: { moved: number };
  error?: string;
}

export interface DeleteItemResult {
  success: boolean;
  data?: { id: string };
  error?: string;
}

// POST /api/upload: where the browser PUTs the file, and the key to send with createItem
export interface UploadUrlResponse {
  success: boolean;
  data?: { uploadUrl: string; key: string; contentType: string };
  error?: string;
}

export interface ItemDetailResponse {
  success: boolean;
  data?: ItemDetailData;
  error?: string;
}

// What toggleItemPin returns: the stored value after the flip
export interface TogglePinResult {
  success: boolean;
  data?: { isPinned: boolean };
  error?: string;
}
