"use server";

import { auth } from "@/auth";
import { getCollections } from "@/lib/db/collections";
import { getSearchItems } from "@/lib/db/items";
import { GENERIC_ERROR, SIGNED_OUT_ERROR } from "@/lib/constants/errors";
import type { SearchDataResult } from "@/types/search";

// Everything the command palette searches, loaded once so typing never waits on the server
export async function getSearchData(): Promise<SearchDataResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  try {
    const [items, collections] = await Promise.all([getSearchItems(userId), getCollections(userId)]);
    return {
      success: true,
      data: {
        items,
        collections: collections.map(({ id, name, itemCount }) => ({ id, name, itemCount })),
      },
    };
  } catch (error) {
    console.error("Load search data failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}
