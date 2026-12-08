import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { CollectionData } from "@/lib/validations/collections";
import type { CollectionInfo } from "@/types/collections";

const RECENT_COLLECTIONS_LIMIT = 6;
const SIDEBAR_RECENT_COLLECTIONS_LIMIT = 5;

export interface CollectionItemType {
  id: string;
  name: string;
  itemCount: number;
}

export interface CollectionSummary {
  id: string;
  name: string;
  description: string | null;
  isFavorite: boolean;
  itemCount: number;
  // Sorted by item count (most-used first), so types[0] is the dominant type.
  types: CollectionItemType[];
}

export interface SidebarCollections {
  favorites: CollectionSummary[];
  recent: CollectionSummary[];
}

export interface CollectionStats {
  collections: number;
  favoriteCollections: number;
}

function summarizeTypes(itemTypes: { id: string; name: string }[]): CollectionItemType[] {
  const counts = new Map<string, CollectionItemType>();

  for (const { id, name } of itemTypes) {
    const entry = counts.get(id) ?? { id, name, itemCount: 0 };
    entry.itemCount += 1;
    counts.set(id, entry);
  }

  return [...counts.values()].toSorted(
    (a, b) => b.itemCount - a.itemCount || a.name.localeCompare(b.name),
  );
}

const COLLECTION_SUMMARY_SELECT = {
  id: true,
  name: true,
  description: true,
  isFavorite: true,
  items: {
    select: { item: { select: { itemType: { select: { id: true, name: true } } } } },
  },
} satisfies Prisma.CollectionSelect;

type CollectionSummaryRow = Prisma.CollectionGetPayload<{
  select: typeof COLLECTION_SUMMARY_SELECT;
}>;

function toCollectionSummary({ items, ...collection }: CollectionSummaryRow): CollectionSummary {
  return {
    ...collection,
    itemCount: items.length,
    types: summarizeTypes(items.map(({ item }) => item.itemType)),
  };
}

export async function getRecentCollections(userId: string): Promise<CollectionSummary[]> {
  const collections = await prisma.collection.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: RECENT_COLLECTIONS_LIMIT,
    select: COLLECTION_SUMMARY_SELECT,
  });

  return collections.map(toCollectionSummary);
}

export async function getSidebarCollections(userId: string): Promise<SidebarCollections> {
  const [favorites, recent] = await Promise.all([
    prisma.collection.findMany({
      where: { userId, isFavorite: true },
      orderBy: { name: "asc" },
      select: COLLECTION_SUMMARY_SELECT,
    }),
    prisma.collection.findMany({
      where: { userId, isFavorite: false },
      orderBy: { createdAt: "desc" },
      take: SIDEBAR_RECENT_COLLECTIONS_LIMIT,
      select: COLLECTION_SUMMARY_SELECT,
    }),
  ]);

  return {
    favorites: favorites.map(toCollectionSummary),
    recent: recent.map(toCollectionSummary),
  };
}

export async function getCollectionStats(userId: string): Promise<CollectionStats> {
  const [collections, favoriteCollections] = await Promise.all([
    prisma.collection.count({ where: { userId } }),
    prisma.collection.count({ where: { userId, isFavorite: true } }),
  ]);

  return { collections, favoriteCollections };
}

export async function createCollection(
  userId: string,
  data: CollectionData,
): Promise<CollectionInfo> {
  return prisma.collection.create({
    data: { name: data.name, description: data.description, user: { connect: { id: userId } } },
    select: { id: true, name: true, description: true, isFavorite: true },
  });
}
