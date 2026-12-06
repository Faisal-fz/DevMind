import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  getFileItems,
  getItemsByType,
  type FileListItem,
  type ItemSummary,
} from "@/lib/db/items";
import type { FolderData } from "@/lib/validations/folders";
import type { FolderInfo } from "@/types/folders";

const FOLDER_SELECT = {
  id: true,
  name: true,
  color: true,
  isFavorite: true,
} satisfies Prisma.FolderSelect;

type FolderTypeName = "image" | "file";

export interface FolderSummary extends FolderInfo {
  imageCount: number;
  fileCount: number;
  // Latest image with a stored file, shown as the folder's cover
  coverImageId: string | null;
}

export interface FolderDetail extends FolderInfo {
  images: ItemSummary[];
  files: FileListItem[];
}

// Number of items of one type in each of the user's folders, by folder id
async function countFolderItems(
  userId: string,
  typeName: FolderTypeName,
): Promise<Map<string, number>> {
  const groups = await prisma.item.groupBy({
    by: ["folderId"],
    where: { userId, folderId: { not: null }, itemType: { name: typeName, isSystem: true } },
    _count: { _all: true },
  });

  return new Map(
    groups.flatMap(({ folderId, _count }) => (folderId ? [[folderId, _count._all]] : [])),
  );
}

// The user's folders, favorites first then by name, with per-type counts and a cover image
export async function getFolders(userId: string): Promise<FolderSummary[]> {
  const [folders, imageCounts, fileCounts] = await Promise.all([
    prisma.folder.findMany({
      where: { userId },
      orderBy: [{ isFavorite: "desc" }, { name: "asc" }],
      select: {
        ...FOLDER_SELECT,
        items: {
          where: { itemType: { name: "image", isSystem: true }, fileUrl: { not: null } },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { id: true },
        },
      },
    }),
    countFolderItems(userId, "image"),
    countFolderItems(userId, "file"),
  ]);

  return folders.map(({ items, ...folder }) => ({
    ...folder,
    imageCount: imageCounts.get(folder.id) ?? 0,
    fileCount: fileCounts.get(folder.id) ?? 0,
    coverImageId: items[0]?.id ?? null,
  }));
}

// Scoped to the owner, so another user's folder id returns null
export async function getFolderDetail(
  userId: string,
  folderId: string,
): Promise<FolderDetail | null> {
  const folder = await prisma.folder.findFirst({
    where: { id: folderId, userId },
    select: FOLDER_SELECT,
  });
  if (!folder) return null;

  const [images, files] = await Promise.all([
    getItemsByType(userId, "image", { folderId }),
    getFileItems(userId, { folderId }),
  ]);
  return { ...folder, images, files };
}

export async function hasFolders(userId: string): Promise<boolean> {
  const count = await prisma.folder.count({ where: { userId } });
  return count > 0;
}

// Names are unique per user ignoring case; pass the folder being renamed to skip it
export async function isFolderNameTaken(
  userId: string,
  name: string,
  excludeFolderId?: string,
): Promise<boolean> {
  const count = await prisma.folder.count({
    where: {
      userId,
      name: { equals: name, mode: "insensitive" },
      ...(excludeFolderId && { id: { not: excludeFolderId } }),
    },
  });
  return count > 0;
}

export async function createFolder(userId: string, data: FolderData): Promise<FolderInfo> {
  return prisma.folder.create({
    data: { name: data.name, color: data.color, user: { connect: { id: userId } } },
    select: FOLDER_SELECT,
  });
}

// Scoped to the owner, so another user's folder id returns null and nothing is changed
export async function updateFolder(
  userId: string,
  folderId: string,
  data: FolderData,
): Promise<FolderInfo | null> {
  const { count } = await prisma.folder.updateMany({
    where: { id: folderId, userId },
    data: { name: data.name, color: data.color },
  });
  if (count === 0) return null;
  return prisma.folder.findFirst({ where: { id: folderId, userId }, select: FOLDER_SELECT });
}

// Scoped to the owner; returns null when the folder doesn't exist or isn't the user's
export async function toggleFolderFavorite(
  userId: string,
  folderId: string,
): Promise<FolderInfo | null> {
  const folder = await prisma.folder.findFirst({
    where: { id: folderId, userId },
    select: { isFavorite: true },
  });
  if (!folder) return null;

  return prisma.folder.update({
    where: { id: folderId },
    data: { isFavorite: !folder.isFavorite },
    select: FOLDER_SELECT,
  });
}

// Owner-scoped in the same query. The folder's items stay and become unfiled (onDelete: SetNull).
export async function deleteFolder(userId: string, folderId: string): Promise<boolean> {
  const { count } = await prisma.folder.deleteMany({ where: { id: folderId, userId } });
  return count > 0;
}
