import { prisma } from "@/lib/prisma";
import { getItemTypeOrder } from "@/lib/constants/item-types";
import type { ItemTypeSummary } from "@/lib/db/items";

export interface UserProfile {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  createdAt: Date;
  /** Email/password accounts have a password; GitHub-only accounts don't */
  hasPassword: boolean;
}

export interface ProfileStats {
  items: number;
  collections: number;
  itemTypes: ItemTypeSummary[];
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, image: true, createdAt: true, password: true },
  });
  if (!user) return null;

  const { password, ...profile } = user;
  return { ...profile, hasPassword: Boolean(password) };
}

export async function getProfileStats(userId: string): Promise<ProfileStats> {
  const [items, collections, itemTypes] = await Promise.all([
    prisma.item.count({ where: { userId } }),
    prisma.collection.count({ where: { userId } }),
    prisma.itemType.findMany({
      where: { isSystem: true },
      select: { id: true, name: true, _count: { select: { items: { where: { userId } } } } },
    }),
  ]);

  return {
    items,
    collections,
    itemTypes: itemTypes
      .map(({ _count, ...itemType }) => ({ ...itemType, itemCount: _count.items }))
      .toSorted((a, b) => getItemTypeOrder(a.name) - getItemTypeOrder(b.name)),
  };
}
