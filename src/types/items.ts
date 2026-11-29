import type { ItemDetail } from "@/lib/db/items";

// ItemDetail as it arrives over JSON from GET /api/items/[id], with dates as ISO strings.
export type ItemDetailData = Omit<ItemDetail, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
};

export interface ItemDetailResponse {
  success: boolean;
  data?: ItemDetailData;
  error?: string;
}
