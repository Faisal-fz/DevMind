import { defaultFilter } from "cmdk";
import type { SearchCollection, SearchData, SearchItem } from "@/types/search";

// Most results rendered per group, so a large library keeps the palette fast
export const SEARCH_RESULTS_LIMIT = 50;

export interface SearchResults {
  items: SearchItem[];
  collections: SearchCollection[];
  // Whether the best collection match beats the best item match, so its group is listed first
  collectionsFirst: boolean;
}

interface Scored<T> {
  entry: T;
  score: number;
}

// Keeps matches only, best first; ties keep the original order (items: most recently updated)
function rank<T>(entries: T[], score: (entry: T) => number, limit: number): Scored<T>[] {
  return entries
    .map((entry) => ({ entry, score: score(entry) }))
    .filter(({ score }) => score > 0)
    .toSorted((a, b) => b.score - a.score)
    .slice(0, limit);
}

// Fuzzy-matches items (title, then preview and type) and collections (name) with cmdk's scorer
export function searchPalette(
  data: SearchData,
  query: string,
  limit: number = SEARCH_RESULTS_LIMIT,
): SearchResults {
  const search = query.trim();
  if (!search) {
    return {
      items: data.items.slice(0, limit),
      collections: data.collections.slice(0, limit),
      collectionsFirst: false,
    };
  }

  const items = rank(
    data.items,
    (item) => defaultFilter(item.title, search, [item.preview ?? "", item.typeName]),
    limit,
  );
  const collections = rank(data.collections, (collection) => defaultFilter(collection.name, search), limit);

  return {
    items: items.map(({ entry }) => entry),
    collections: collections.map(({ entry }) => entry),
    collectionsFirst: (collections[0]?.score ?? 0) > (items[0]?.score ?? 0),
  };
}
