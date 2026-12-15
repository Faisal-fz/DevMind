import { prisma } from "@/lib/prisma";
import { hasProAccess, isBillingEnabled, isGatingEnabled } from "@/lib/billing/access";
import { FREE_LIMITS } from "@/lib/constants/billing";
import { isProItemType } from "@/lib/constants/item-types";
import { getSubscriptionState } from "@/lib/db/billing";

export interface LimitCheck {
  allowed: boolean;
  // Only set when a count was checked against the free limit
  used?: number;
  limit?: number;
}

// Always pass session.user.id: counts are scoped to the signed-in user
export async function userHasProAccess(userId: string): Promise<boolean> {
  const state = await getSubscriptionState(userId);
  return state !== null && hasProAccess(state);
}

// Whether to offer a new checkout. A halted subscription is still live at Razorpay, so those users fix their
// payment method in settings instead: a second checkout could bill them twice.
export async function userCanUpgrade(userId: string): Promise<boolean> {
  if (!isBillingEnabled()) return false;
  const state = await getSubscriptionState(userId);
  return state !== null && state.subscriptionStatus !== "HALTED" && !hasProAccess(state);
}

// Gating off or Pro: nothing to check
async function isUnlimited(userId: string): Promise<boolean> {
  return !isGatingEnabled() || (await userHasProAccess(userId));
}

function checkCount(used: number, limit: number): LimitCheck {
  return { allowed: used < limit, used, limit };
}

// Two creates at once can both pass and go one over; that's fine for a soft limit
export async function canCreateItem(userId: string): Promise<LimitCheck> {
  if (await isUnlimited(userId)) return { allowed: true };
  return checkCount(await prisma.item.count({ where: { userId } }), FREE_LIMITS.items);
}

export async function canCreateCollection(userId: string): Promise<LimitCheck> {
  if (await isUnlimited(userId)) return { allowed: true };
  return checkCount(await prisma.collection.count({ where: { userId } }), FREE_LIMITS.collections);
}

// File and image uploads are Pro only
export async function canUploadFiles(userId: string): Promise<LimitCheck> {
  return { allowed: await isUnlimited(userId) };
}

// AI features are Pro only
export async function canUseAi(userId: string): Promise<LimitCheck> {
  return { allowed: await isUnlimited(userId) };
}

// The files and images pages are Pro only; every other type is open to everyone
export async function canViewItemType(userId: string, typeName: string): Promise<LimitCheck> {
  return { allowed: !isProItemType(typeName) || (await isUnlimited(userId)) };
}
