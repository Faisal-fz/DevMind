import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { DEMO_USER_EMAIL } from "@/lib/db/demo-user";
import {
  getItemTypeOrder,
  hasContentField,
  hasLanguageField,
  hasUrlField,
} from "@/lib/constants/item-types";
import type { CreateItemData, UpdateItemData } from "@/lib/validations/items";

const RECENT_ITEMS_LIMIT = 10;

const ITEM_SUMMARY_SELECT = {
  id: true,
  title: true,
  description: true,
  isFavorite: true,
  isPinned: true,
  updatedAt: true,
  itemType: { select: { name: true } },
  tags: { select: { name: true }, orderBy: { name: "asc" } },
} satisfies Prisma.ItemSelect;

type ItemSummaryRow = Prisma.ItemGetPayload<{ select: typeof ITEM_SUMMARY_SELECT }>;

export interface ItemSummary {
  id: string;
  title: string;
  description: string | null;
  isFavorite: boolean;
  isPinned: boolean;
  updatedAt: Date;
  typeName: string;
  tags: string[];
}

export interface ItemStats {
  items: number;
  favoriteItems: number;
}

function toItemSummary({ itemType, tags, ...item }: ItemSummaryRow): ItemSummary {
  return {
    ...item,
    typeName: itemType.name,
    tags: tags.map((tag) => tag.name),
  };
}

export async function getPinnedItems(email: string = DEMO_USER_EMAIL): Promise<ItemSummary[]> {
  const items = await prisma.item.findMany({
    where: { user: { email }, isPinned: true },
    orderBy: { updatedAt: "desc" },
    select: ITEM_SUMMARY_SELECT,
  });

  return items.map(toItemSummary);
}

export async function getRecentItems(email: string = DEMO_USER_EMAIL): Promise<ItemSummary[]> {
  const items = await prisma.item.findMany({
    where: { user: { email } },
    orderBy: { updatedAt: "desc" },
    take: RECENT_ITEMS_LIMIT,
    select: ITEM_SUMMARY_SELECT,
  });

  return items.map(toItemSummary);
}

export async function getItemsByType(userId: string, typeName: string): Promise<ItemSummary[]> {
  const items = await prisma.item.findMany({
    where: { userId, itemType: { name: typeName, isSystem: true } },
    orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
    select: ITEM_SUMMARY_SELECT,
  });

  return items.map(toItemSummary);
}

const ITEM_DETAIL_SELECT = {
  id: true,
  title: true,
  contentType: true,
  content: true,
  fileUrl: true,
  fileName: true,
  fileSize: true,
  url: true,
  description: true,
  isFavorite: true,
  isPinned: true,
  language: true,
  createdAt: true,
  updatedAt: true,
  itemType: { select: { name: true } },
  tags: { select: { name: true }, orderBy: { name: "asc" } },
  collections: {
    select: { collection: { select: { id: true, name: true } } },
    orderBy: { collection: { name: "asc" } },
  },
} satisfies Prisma.ItemSelect;

export interface ItemDetail {
  id: string;
  title: string;
  contentType: "TEXT" | "FILE" | "URL";
  content: string | null;
  fileUrl: string | null;
  fileName: string | null;
  fileSize: number | null;
  url: string | null;
  description: string | null;
  isFavorite: boolean;
  isPinned: boolean;
  language: string | null;
  createdAt: Date;
  updatedAt: Date;
  typeName: string;
  tags: string[];
  collections: { id: string; name: string }[];
}

type ItemDetailRow = Prisma.ItemGetPayload<{ select: typeof ITEM_DETAIL_SELECT }>;

function toItemDetail({ itemType, tags, collections, ...rest }: ItemDetailRow): ItemDetail {
  return {
    ...rest,
    typeName: itemType.name,
    tags: tags.map((tag) => tag.name),
    collections: collections.map(({ collection }) => collection),
  };
}

// Scoped to the owner, so another user's item id returns null.
export async function getItemDetail(userId: string, itemId: string): Promise<ItemDetail | null> {
  const item = await prisma.item.findFirst({
    where: { id: itemId, userId },
    select: ITEM_DETAIL_SELECT,
  });
  return item ? toItemDetail(item) : null;
}

// Only the fields the item's type can edit are saved; the rest are ignored.
function toUpdateFields(typeName: string, data: UpdateItemData): Prisma.ItemUpdateInput {
  return {
    title: data.title,
    description: data.description,
    content: hasContentField(typeName) ? data.content : undefined,
    language: hasLanguageField(typeName) ? data.language : undefined,
    url: hasUrlField(typeName) ? data.url : undefined,
  };
}

// Scoped to the owner, so another user's item id returns null and nothing is changed.
export async function updateItem(
  userId: string,
  itemId: string,
  data: UpdateItemData,
): Promise<ItemDetail | null> {
  const existing = await prisma.item.findFirst({
    where: { id: itemId, userId },
    select: { itemType: { select: { name: true } } },
  });
  if (!existing) return null;

  const item = await prisma.item.update({
    where: { id: itemId },
    data: {
      ...toUpdateFields(existing.itemType.name, data),
      tags: {
        set: [],
        connectOrCreate: data.tags.map((name) => ({ where: { name }, create: { name } })),
      },
    },
    select: ITEM_DETAIL_SELECT,
  });
  return toItemDetail(item);
}

// Only the fields the type uses are saved. Returns null if the system type is missing.
export async function createItem(userId: string, data: CreateItemData): Promise<ItemDetail | null> {
  const itemType = await prisma.itemType.findFirst({
    where: { name: data.type, isSystem: true },
    select: { id: true },
  });
  if (!itemType) return null;

  const item = await prisma.item.create({
    data: {
      title: data.title,
      description: data.description ?? null,
      contentType: hasUrlField(data.type) ? "URL" : "TEXT",
      content: hasContentField(data.type) ? (data.content ?? null) : null,
      language: hasLanguageField(data.type) ? (data.language ?? null) : null,
      url: hasUrlField(data.type) ? (data.url ?? null) : null,
      user: { connect: { id: userId } },
      itemType: { connect: { id: itemType.id } },
      tags: {
        connectOrCreate: data.tags.map((name) => ({ where: { name }, create: { name } })),
      },
    },
    select: ITEM_DETAIL_SELECT,
  });
  return toItemDetail(item);
}

// Scoped to the owner in the same query, so another user's item id deletes nothing.
// Returns whether an item was deleted. Collection links cascade; tags stay.
export async function deleteItem(userId: string, itemId: string): Promise<boolean> {
  const { count } = await prisma.item.deleteMany({ where: { id: itemId, userId } });
  return count > 0;
}

export interface ItemTypeSummary {
  id: string;
  name: string;
  itemCount: number;
}

export async function getSystemItemTypes(
  email: string = DEMO_USER_EMAIL,
): Promise<ItemTypeSummary[]> {
  const itemTypes = await prisma.itemType.findMany({
    where: { isSystem: true },
    select: {
      id: true,
      name: true,
      _count: { select: { items: { where: { user: { email } } } } },
    },
  });

  return itemTypes
    .map(({ _count, ...itemType }) => ({ ...itemType, itemCount: _count.items }))
    .toSorted((a, b) => getItemTypeOrder(a.name) - getItemTypeOrder(b.name));
}

export async function getItemStats(email: string = DEMO_USER_EMAIL): Promise<ItemStats> {
  const [items, favoriteItems] = await Promise.all([
    prisma.item.count({ where: { user: { email } } }),
    prisma.item.count({ where: { user: { email }, isFavorite: true } }),
  ]);

  return { items, favoriteItems };
}
