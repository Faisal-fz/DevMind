import type { ContentType, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { DEMO_USER_EMAIL } from "@/lib/db/demo-user";
import {
  getItemTypeOrder,
  hasContentField,
  hasLanguageField,
  hasUrlField,
} from "@/lib/constants/item-types";
import { FOLDER_ITEM_TYPES, isFolderItemType } from "@/lib/constants/folders";
import type { CreateItemData, UpdateItemData } from "@/lib/validations/items";
import { toSearchPreview } from "@/lib/search";
import type { SearchItem } from "@/types/search";
import { DASHBOARD_RECENT_ITEMS_LIMIT } from "@/lib/constants/pagination";
import { getPageQuery, type PageOptions, type PaginatedResult } from "@/lib/pagination";

const ITEM_SUMMARY_SELECT = {
  id: true,
  title: true,
  description: true,
  isFavorite: true,
  isPinned: true,
  updatedAt: true,
  contentType: true,
  content: true,
  url: true,
  fileUrl: true,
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
  // What the card's quick copy puts on the clipboard: the text content or the link (null for files)
  copyText: string | null;
  // Whether a file is stored, so the card can copy its download link (the R2 key stays on the server)
  hasFile: boolean;
}

export interface ItemStats {
  items: number;
  favoriteItems: number;
}

export function toItemSummary({
  itemType,
  tags,
  contentType,
  content,
  url,
  fileUrl,
  ...item
}: ItemSummaryRow): ItemSummary {
  return {
    ...item,
    typeName: itemType.name,
    tags: tags.map((tag) => tag.name),
    copyText: contentType === "URL" ? url : contentType === "TEXT" ? content : null,
    hasFile: contentType === "FILE" && fileUrl !== null,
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
    take: DASHBOARD_RECENT_ITEMS_LIMIT,
    select: ITEM_SUMMARY_SELECT,
  });

  return items.map(toItemSummary);
}

export interface FolderFilter {
  // Leave out for all items, null for items in no folder, or a folder id for that folder's items
  folderId?: string | null;
}

function toFolderWhere({ folderId }: FolderFilter): Prisma.ItemWhereInput {
  return folderId === undefined ? {} : { folderId };
}

const LIST_ORDER_BY = [
  { isPinned: "desc" },
  { updatedAt: "desc" },
] satisfies Prisma.ItemOrderByWithRelationInput[];

function toTypeWhere(userId: string, typeName: string, filter: FolderFilter): Prisma.ItemWhereInput {
  return { userId, itemType: { name: typeName, isSystem: true }, ...toFolderWhere(filter) };
}

// One page of summaries matching where, plus the total for the page links
async function getItemSummaryPage(
  where: Prisma.ItemWhereInput,
  page: PageOptions,
): Promise<PaginatedResult<ItemSummary>> {
  const [items, total] = await Promise.all([
    prisma.item.findMany({
      where,
      orderBy: LIST_ORDER_BY,
      select: ITEM_SUMMARY_SELECT,
      ...getPageQuery(page),
    }),
    prisma.item.count({ where }),
  ]);

  return { items: items.map(toItemSummary), total };
}

export async function getItemsByType(
  userId: string,
  typeName: string,
  filter: FolderFilter = {},
): Promise<ItemSummary[]> {
  const items = await prisma.item.findMany({
    where: toTypeWhere(userId, typeName, filter),
    orderBy: LIST_ORDER_BY,
    select: ITEM_SUMMARY_SELECT,
  });

  return items.map(toItemSummary);
}

// One page of getItemsByType for the /items/[type] list
export function getItemsByTypePage(
  userId: string,
  typeName: string,
  filter: FolderFilter,
  page: PageOptions,
): Promise<PaginatedResult<ItemSummary>> {
  return getItemSummaryPage(toTypeWhere(userId, typeName, filter), page);
}

// One page of the user's items in a collection, in the same order as getItemsByType
export function getCollectionItems(
  userId: string,
  collectionId: string,
  page: PageOptions,
): Promise<PaginatedResult<ItemSummary>> {
  return getItemSummaryPage({ userId, collections: { some: { collectionId } } }, page);
}

export interface FileListItem {
  id: string;
  title: string;
  fileName: string | null;
  fileSize: number | null;
  isFavorite: boolean;
  isPinned: boolean;
  createdAt: Date;
  // Whether a file is stored, so the row only offers Download when there's something to fetch
  hasFile: boolean;
}

const FILE_LIST_SELECT = {
  id: true,
  title: true,
  fileName: true,
  fileSize: true,
  fileUrl: true,
  isFavorite: true,
  isPinned: true,
  createdAt: true,
} satisfies Prisma.ItemSelect;

type FileListRow = Prisma.ItemGetPayload<{ select: typeof FILE_LIST_SELECT }>;

// The R2 key stays on the server; rows only need to know one exists
function toFileListItem({ fileUrl, ...item }: FileListRow): FileListItem {
  return { ...item, hasFile: fileUrl !== null };
}

// Rows for the /items/files list: same order as getItemsByType, plus the file details
export async function getFileItems(
  userId: string,
  filter: FolderFilter = {},
): Promise<FileListItem[]> {
  const items = await prisma.item.findMany({
    where: toTypeWhere(userId, "file", filter),
    orderBy: LIST_ORDER_BY,
    select: FILE_LIST_SELECT,
  });

  return items.map(toFileListItem);
}

// One page of getFileItems, plus the total for the page links
export async function getFileItemsPage(
  userId: string,
  filter: FolderFilter,
  page: PageOptions,
): Promise<PaginatedResult<FileListItem>> {
  const where = toTypeWhere(userId, "file", filter);
  const [items, total] = await Promise.all([
    prisma.item.findMany({
      where,
      orderBy: LIST_ORDER_BY,
      select: FILE_LIST_SELECT,
      ...getPageQuery(page),
    }),
    prisma.item.count({ where }),
  ]);

  return { items: items.map(toFileListItem), total };
}

function getSearchPreviewSource(
  contentType: ContentType,
  item: { content: string | null; url: string | null; fileName: string | null },
): string | null {
  if (contentType === "URL") return item.url;
  if (contentType === "FILE") return item.fileName;
  return item.content;
}

// Every item for the command palette, most recently updated first, with a short content preview
export async function getSearchItems(userId: string): Promise<SearchItem[]> {
  const items = await prisma.item.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      contentType: true,
      content: true,
      url: true,
      fileName: true,
      itemType: { select: { name: true } },
    },
  });

  return items.map(({ id, title, contentType, itemType, ...item }) => ({
    id,
    title,
    typeName: itemType.name,
    preview: toSearchPreview(getSearchPreviewSource(contentType, item)),
  }));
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
  folder: { select: { id: true, name: true, color: true } },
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
  // Whether a file is stored; the R2 key itself stays on the server
  hasFile: boolean;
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
  folder: { id: string; name: string; color: string } | null;
}

type ItemDetailRow = Prisma.ItemGetPayload<{ select: typeof ITEM_DETAIL_SELECT }>;

function toItemDetail({ itemType, tags, collections, fileUrl, ...rest }: ItemDetailRow): ItemDetail {
  return {
    ...rest,
    hasFile: fileUrl !== null,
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

// undefined leaves the folder as it is, null takes the item out of its folder
function toFolderUpdate(
  typeName: string,
  folderId: string | null | undefined,
): Prisma.ItemUpdateInput["folder"] {
  if (!isFolderItemType(typeName) || folderId === undefined) return undefined;
  return folderId === null ? { disconnect: true } : { connect: { id: folderId } };
}

// undefined leaves the collections as they are. Otherwise links to collections that aren't
// listed are removed and missing ones are added; kept links keep their addedAt.
function toCollectionsUpdate(
  itemId: string,
  collectionIds: string[] | undefined,
): Prisma.ItemUpdateInput["collections"] {
  if (collectionIds === undefined) return undefined;
  return {
    deleteMany: { collectionId: { notIn: collectionIds } },
    connectOrCreate: collectionIds.map((collectionId) => ({
      where: { itemId_collectionId: { itemId, collectionId } },
      create: { collection: { connect: { id: collectionId } } },
    })),
  };
}

// Only the fields the item's type can edit are saved; the rest are ignored.
// The caller checks that a folderId and collectionIds belong to the user.
function toUpdateFields(typeName: string, data: UpdateItemData): Prisma.ItemUpdateInput {
  return {
    folder: toFolderUpdate(typeName, data.folderId),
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
      collections: toCollectionsUpdate(itemId, data.collectionIds),
      tags: {
        set: [],
        connectOrCreate: data.tags.map((name) => ({ where: { name }, create: { name } })),
      },
    },
    select: ITEM_DETAIL_SELECT,
  });
  return toItemDetail(item);
}

// An uploaded file checked against R2: its object key, display name and stored size
export interface ItemFileData {
  key: string;
  name: string;
  size: number;
}

function getContentType(typeName: string, file?: ItemFileData): ContentType {
  if (file) return "FILE";
  return hasUrlField(typeName) ? "URL" : "TEXT";
}

// Only the fields the type uses are saved. Returns null if the system type is missing.
// The file's key is saved as fileUrl; files are only served through GET /api/files/[id].
// Only files and images go in a folder; the caller checks that the folder and collections are the user's.
export async function createItem(
  userId: string,
  data: CreateItemData,
  file?: ItemFileData,
): Promise<ItemDetail | null> {
  const itemType = await prisma.itemType.findFirst({
    where: { name: data.type, isSystem: true },
    select: { id: true },
  });
  if (!itemType) return null;

  const item = await prisma.item.create({
    data: {
      title: data.title,
      description: data.description ?? null,
      contentType: getContentType(data.type, file),
      content: hasContentField(data.type) ? (data.content ?? null) : null,
      language: hasLanguageField(data.type) ? (data.language ?? null) : null,
      url: hasUrlField(data.type) ? (data.url ?? null) : null,
      fileUrl: file?.key ?? null,
      fileName: file?.name ?? null,
      fileSize: file?.size ?? null,
      user: { connect: { id: userId } },
      itemType: { connect: { id: itemType.id } },
      folder:
        isFolderItemType(data.type) && data.folderId
          ? { connect: { id: data.folderId } }
          : undefined,
      collections: {
        create: (data.collectionIds ?? []).map((collectionId) => ({
          collection: { connect: { id: collectionId } },
        })),
      },
      tags: {
        connectOrCreate: data.tags.map((name) => ({ where: { name }, create: { name } })),
      },
    },
    select: ITEM_DETAIL_SELECT,
  });
  return toItemDetail(item);
}

// Moves the user's file and image items into a folder (or out of folders with null).
// Owner-scoped in the same query; other types and other users' ids are skipped.
// The caller checks that the folder is the user's. Returns how many items were moved.
export async function moveItemsToFolder(
  userId: string,
  itemIds: string[],
  folderId: string | null,
): Promise<number> {
  const { count } = await prisma.item.updateMany({
    where: {
      id: { in: itemIds },
      userId,
      itemType: { name: { in: [...FOLDER_ITEM_TYPES] }, isSystem: true },
    },
    data: { folderId },
  });
  return count;
}

export interface DeletedItem {
  // R2 key of the item's file, for the caller to remove from storage
  fileKey: string | null;
}

// Scoped to the owner in the same query, so another user's item id deletes nothing.
// Returns null when nothing was deleted. Collection links cascade; tags stay.
export async function deleteItem(userId: string, itemId: string): Promise<DeletedItem | null> {
  const item = await prisma.item.findFirst({
    where: { id: itemId, userId },
    select: { fileUrl: true },
  });
  if (!item) return null;

  // Still owner-scoped, and a count of 0 means another request deleted it first
  const { count } = await prisma.item.deleteMany({ where: { id: itemId, userId } });
  return count > 0 ? { fileKey: item.fileUrl } : null;
}

// Flips the stored favorite flag, owner-scoped; null if the item isn't found.
// updatedAt is kept, so favoriting doesn't count as an edit or reorder "recent" lists.
export async function toggleItemFavorite(
  userId: string,
  itemId: string,
): Promise<{ isFavorite: boolean } | null> {
  const item = await prisma.item.findFirst({
    where: { id: itemId, userId },
    select: { isFavorite: true, updatedAt: true },
  });
  if (!item) return null;

  const isFavorite = !item.isFavorite;
  const { count } = await prisma.item.updateMany({
    where: { id: itemId, userId },
    data: { isFavorite, updatedAt: item.updatedAt },
  });
  return count > 0 ? { isFavorite } : null;
}

// Flips the stored pin flag and keeps updatedAt, so pinning doesn't count as an edit
export async function toggleItemPin(
  userId: string,
  itemId: string,
): Promise<{ isPinned: boolean } | null> {
  const item = await prisma.item.findFirst({
    where: { id: itemId, userId },
    select: { isPinned: true, updatedAt: true },
  });
  if (!item) return null;

  const isPinned = !item.isPinned;
  const { count } = await prisma.item.updateMany({
    where: { id: itemId, userId },
    data: { isPinned, updatedAt: item.updatedAt },
  });
  return count > 0 ? { isPinned } : null;
}

export interface ItemFile {
  key: string;
  fileName: string;
  typeName: string;
}

// The stored file of one of the user's items, or null if the item doesn't exist or has none
export async function getItemFile(userId: string, itemId: string): Promise<ItemFile | null> {
  const item = await prisma.item.findFirst({
    where: { id: itemId, userId, contentType: "FILE" },
    select: { fileUrl: true, fileName: true, itemType: { select: { name: true } } },
  });
  if (!item?.fileUrl) return null;
  return { key: item.fileUrl, fileName: item.fileName ?? "download", typeName: item.itemType.name };
}

// Each uploaded file belongs to one item, so deleting that item can safely delete the file
export async function isFileKeyInUse(key: string): Promise<boolean> {
  const count = await prisma.item.count({ where: { fileUrl: key } });
  return count > 0;
}

// R2 keys of all the user's files, e.g. to clean up storage when the account is deleted
export async function getUserFileKeys(userId: string): Promise<string[]> {
  const items = await prisma.item.findMany({
    where: { userId, contentType: "FILE", fileUrl: { not: null } },
    select: { fileUrl: true },
  });
  return items.flatMap((item) => (item.fileUrl ? [item.fileUrl] : []));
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
