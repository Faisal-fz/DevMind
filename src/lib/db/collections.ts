import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { getCollectionItems, type ItemSummary } from "@/lib/db/items";
import type { CollectionData } from "@/lib/validations/collections";
import type { CollectionInfo, CollectionOption } from "@/types/collections";
import { DASHBOARD_COLLECTIONS_LIMIT } from "@/lib/constants/pagination";
import { getPageQuery, type PageOptions, type PaginatedResult } from "@/lib/pagination";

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

const COLLECTION_INFO_SELECT = {
  id: true,
  name: true,
  description: true,
  isFavorite: true,
} satisfies Prisma.CollectionSelect;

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
    take: DASHBOARD_COLLECTIONS_LIMIT,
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

const COLLECTIONS_ORDER_BY = [
  { isFavorite: "desc" },
  { name: "asc" },
] satisfies Prisma.CollectionOrderByWithRelationInput[];

// Every collection (for the command palette): favorites first, then by name
export async function getCollections(userId: string): Promise<CollectionSummary[]> {
  const collections = await prisma.collection.findMany({
    where: { userId },
    orderBy: COLLECTIONS_ORDER_BY,
    select: COLLECTION_SUMMARY_SELECT,
  });

  return collections.map(toCollectionSummary);
}

// One page of collections for the /collections page, in the same order as getCollections
export async function getCollectionsPage(
  userId: string,
  page: PageOptions,
): Promise<PaginatedResult<CollectionSummary>> {
  const [collections, total] = await Promise.all([
    prisma.collection.findMany({
      where: { userId },
      orderBy: COLLECTIONS_ORDER_BY,
      select: COLLECTION_SUMMARY_SELECT,
      ...getPageQuery(page),
    }),
    prisma.collection.count({ where: { userId } }),
  ]);

  return { items: collections.map(toCollectionSummary), total };
}

export interface CollectionDetail extends CollectionInfo {
  // One page of the collection's items
  items: ItemSummary[];
  // Every item in the collection, across all pages
  itemCount: number;
}

// One of the user's collections with a page of its items, or null if it's missing or another user's
export async function getCollectionDetail(
  userId: string,
  collectionId: string,
  page: PageOptions,
): Promise<CollectionDetail | null> {
  const collection = await prisma.collection.findFirst({
    where: { id: collectionId, userId },
    select: COLLECTION_INFO_SELECT,
  });
  if (!collection) return null;

  const { items, total } = await getCollectionItems(userId, collectionId, page);
  return { ...collection, items, itemCount: total };
}

export async function getCollectionStats(userId: string): Promise<CollectionStats> {
  const [collections, favoriteCollections] = await Promise.all([
    prisma.collection.count({ where: { userId } }),
    prisma.collection.count({ where: { userId, isFavorite: true } }),
  ]);

  return { collections, favoriteCollections };
}

// The user's collections for the collection picker in the new item dialog and the drawer
export async function getCollectionOptions(userId: string): Promise<CollectionOption[]> {
  return prisma.collection.findMany({
    where: { userId },
    orderBy: [{ isFavorite: "desc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
}

// Whether every id is one of the user's collections, before adding an item to them.
// Expects ids without duplicates (the item schemas remove them).
export async function areUserCollections(userId: string, collectionIds: string[]): Promise<boolean> {
  if (collectionIds.length === 0) return true;
  const count = await prisma.collection.count({ where: { id: { in: collectionIds }, userId } });
  return count === collectionIds.length;
}

export async function createCollection(
  userId: string,
  data: CollectionData,
): Promise<CollectionInfo> {
  return prisma.collection.create({
    data: { name: data.name, description: data.description, user: { connect: { id: userId } } },
    select: COLLECTION_INFO_SELECT,
  });
}

// Scoped to the owner; returns null when the collection doesn't exist or isn't the user's
export async function updateCollection(
  userId: string,
  collectionId: string,
  data: CollectionData,
): Promise<CollectionInfo | null> {
  const { count } = await prisma.collection.updateMany({
    where: { id: collectionId, userId },
    data: { name: data.name, description: data.description },
  });
  if (count === 0) return null;
  return prisma.collection.findFirst({
    where: { id: collectionId, userId },
    select: COLLECTION_INFO_SELECT,
  });
}

// Flips the stored favorite flag, owner-scoped; null if the collection isn't found.
// updatedAt is kept, so favoriting doesn't count as an edit.
export async function toggleCollectionFavorite(
  userId: string,
  collectionId: string,
): Promise<{ isFavorite: boolean } | null> {
  const collection = await prisma.collection.findFirst({
    where: { id: collectionId, userId },
    select: { isFavorite: true, updatedAt: true },
  });
  if (!collection) return null;

  const isFavorite = !collection.isFavorite;
  const { count } = await prisma.collection.updateMany({
    where: { id: collectionId, userId },
    data: { isFavorite, updatedAt: collection.updatedAt },
  });
  return count > 0 ? { isFavorite } : null;
}

// Deletes only the collection: its item links cascade, the items themselves stay
export async function deleteCollection(userId: string, collectionId: string): Promise<boolean> {
  const { count } = await prisma.collection.deleteMany({ where: { id: collectionId, userId } });
  return count > 0;
}
