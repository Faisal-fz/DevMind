import { prisma } from "@/lib/prisma";
import { getBillingPlanByPlanId } from "@/lib/billing/plans";
import { computeIsPro, mapRazorpayStatus } from "@/lib/billing/status";
import type { RazorpaySubscriptionEntity, SyncedSubscription } from "@/types/billing";

const OWNER_SELECT = { id: true, razorpaySubscriptionId: true } as const;

interface SubscriptionOwner {
  id: string;
  razorpaySubscriptionId: string | null;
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

// Copies a Razorpay subscription onto its user and recomputes the cached isPro flag (the only writer of it).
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
  const currentPeriodEnd = entity.current_end ? new Date(entity.current_end * 1000) : null;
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
    },
  });
  if (count === 0) return null;

  return { userId: owner.id, status, plan, currentPeriodEnd, isPro };
}
