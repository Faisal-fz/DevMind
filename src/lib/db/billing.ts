import { prisma } from "@/lib/prisma";
import { getBillingPlanByPlanId } from "@/lib/billing/plans";
import { computeIsPro, mapRazorpayStatus } from "@/lib/billing/status";
import { getRazorpay } from "@/lib/razorpay";
import type { BillingPlan, SubscriptionStatus } from "@/generated/prisma/client";
import type {
  BillingSummary,
  RazorpaySubscriptionEntity,
  SubscriptionState,
  SyncedSubscription,
} from "@/types/billing";

// A failed lookup only hides the payment link, so the settings page still loads
async function getSubscriptionShortUrl(subscriptionId: string): Promise<string | null> {
  try {
    const subscription = await getRazorpay().subscriptions.fetch(subscriptionId);
    return subscription.short_url || null;
  } catch (error) {
    console.error(`Failed to fetch subscription ${subscriptionId}:`, error);
    return null;
  }
}

export async function getBillingSummary(userId: string): Promise<BillingSummary | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      razorpaySubscriptionId: true,
      subscriptionStatus: true,
      subscriptionPlan: true,
      currentPeriodEnd: true,
      isPro: true,
      cancelAtPeriodEnd: true,
    },
  });
  if (!user) return null;

  const shortUrl =
    user.subscriptionStatus === "HALTED" && user.razorpaySubscriptionId
      ? await getSubscriptionShortUrl(user.razorpaySubscriptionId)
      : null;

  return {
    status: user.subscriptionStatus,
    plan: user.subscriptionPlan,
    currentPeriodEnd: user.currentPeriodEnd,
    isPro: user.isPro,
    cancelAtPeriodEnd: user.cancelAtPeriodEnd,
    shortUrl,
  };
}

export async function getSubscriptionState(userId: string): Promise<SubscriptionState | null> {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      razorpaySubscriptionId: true,
      subscriptionStatus: true,
      currentPeriodEnd: true,
      cancelAtPeriodEnd: true,
    },
  });
}

// Records that the user cancelled at the end of the period, only if the subscription is still theirs.
// Returns false when another request replaced it first.
export async function markCancelAtPeriodEnd(userId: string, subscriptionId: string): Promise<boolean> {
  const { count } = await prisma.user.updateMany({
    where: { id: userId, razorpaySubscriptionId: subscriptionId },
    data: { cancelAtPeriodEnd: true },
  });
  return count > 0;
}

// Saves a subscription just created at Razorpay, only if the user's subscription is still the one read
// before creating it. Returns false when another request changed it first.
export async function saveCreatedSubscription(
  userId: string,
  previous: SubscriptionState,
  subscription: { id: string; plan: BillingPlan },
): Promise<boolean> {
  const { count } = await prisma.user.updateMany({
    where: {
      id: userId,
      razorpaySubscriptionId: previous.razorpaySubscriptionId,
      subscriptionStatus: previous.subscriptionStatus,
    },
    data: {
      razorpaySubscriptionId: subscription.id,
      subscriptionStatus: "CREATED",
      subscriptionPlan: subscription.plan,
      currentPeriodEnd: null,
      isPro: false,
      cancelAtPeriodEnd: false,
    },
  });
  return count > 0;
}

const ENDED_STATUSES: ReadonlySet<SubscriptionStatus> = new Set(["CANCELLED", "COMPLETED"]);

const OWNER_SELECT = { id: true, razorpaySubscriptionId: true, currentPeriodEnd: true } as const;

interface SubscriptionOwner {
  id: string;
  razorpaySubscriptionId: string | null;
  currentPeriodEnd: Date | null;
}

// The end of the last period that was paid for. When a renewal fails, Razorpay has already moved
// current_end to the end of the new, unpaid period, so its date only counts while the subscription is
// active. In any other status the date saved while it was last active is kept.
function getPaidPeriodEnd(
  entity: RazorpaySubscriptionEntity,
  status: SubscriptionStatus,
  owner: SubscriptionOwner,
): Date | null {
  if (status === "ACTIVE") return entity.current_end ? new Date(entity.current_end * 1000) : null;
  return owner.razorpaySubscriptionId === entity.id ? owner.currentPeriodEnd : null;
}

function getNotesUserId(notes: RazorpaySubscriptionEntity["notes"]): string | null {
  if (!notes || Array.isArray(notes)) return null;
  const { userId } = notes;
  return typeof userId === "string" && userId !== "" ? userId : null;
}

// The user the subscription is saved on, else the user named in its notes, but only if they have no
// subscription saved yet (covers the moment between creating it at Razorpay and saving its ID)
async function findSubscriptionOwner(
  entity: RazorpaySubscriptionEntity,
): Promise<SubscriptionOwner | null> {
  const owner = await prisma.user.findUnique({
    where: { razorpaySubscriptionId: entity.id },
    select: OWNER_SELECT,
  });
  if (owner) return owner;

  const userId = getNotesUserId(entity.notes);
  if (!userId) return null;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: OWNER_SELECT });
  return user?.razorpaySubscriptionId === null ? user : null;
}

// Copies a Razorpay subscription onto its user and recomputes the cached isPro flag (the only place it can
// become true; saveCreatedSubscription only clears it for a new, unpaid subscription).
// Returns null when no user owns the subscription, or when the user's subscription changed meanwhile.
export async function syncSubscription(
  entity: RazorpaySubscriptionEntity,
  now: Date = new Date(),
): Promise<SyncedSubscription | null> {
  const owner = await findSubscriptionOwner(entity);
  if (!owner) return null;

  const status = mapRazorpayStatus(entity.status);
  const plan = getBillingPlanByPlanId(entity.plan_id);
  if (!plan) console.error(`Unknown Razorpay plan: ${entity.plan_id}`);
  const currentPeriodEnd = getPaidPeriodEnd(entity, status, owner);
  const isPro = computeIsPro(status, currentPeriodEnd, now);

  // Matching the subscription ID we found keeps a subscription saved in the meantime from being overwritten
  const { count } = await prisma.user.updateMany({
    where: { id: owner.id, razorpaySubscriptionId: owner.razorpaySubscriptionId },
    data: {
      razorpaySubscriptionId: entity.id,
      subscriptionStatus: status,
      subscriptionPlan: plan,
      currentPeriodEnd,
      isPro,
      // Razorpay's entity doesn't say whether a cancellation is scheduled, so the flag is only cleared
      // once the subscription has actually ended
      ...(ENDED_STATUSES.has(status) && { cancelAtPeriodEnd: false }),
    },
  });
  if (count === 0) return null;

  return { userId: owner.id, status, plan, currentPeriodEnd, isPro };
}
