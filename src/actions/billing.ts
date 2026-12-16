"use server";

import type { BillingPlan, SubscriptionStatus } from "@/generated/prisma/client";
import { isBillingEnabled } from "@/lib/billing/access";
import { cancelSubscriptionNow } from "@/lib/billing/cancel";
import { getBillingPlanId } from "@/lib/billing/plans";
import { computeIsPro } from "@/lib/billing/status";
import {
  getLeftoverSubscriptionAction,
  isRazorpayNotFoundError,
  toSubscriptionEntity,
} from "@/lib/billing/subscriptions";
import { SUBSCRIPTION_TOTAL_COUNT } from "@/lib/constants/billing";
import { GENERIC_ERROR, SIGNED_OUT_ERROR } from "@/lib/constants/errors";
import {
  getSubscriptionState,
  markCancelAtPeriodEnd,
  saveCreatedSubscription,
  syncSubscription,
} from "@/lib/db/billing";
import { checkRateLimit, rateLimitMessage } from "@/lib/rate-limit";
import { getRazorpay, verifySubscriptionSignature } from "@/lib/razorpay";
import { getUserId } from "@/lib/session";
import {
  createSubscriptionSchema,
  verifySubscriptionPaymentSchema,
} from "@/lib/validations/billing";
import type {
  CancelSubscriptionResult,
  CreateSubscriptionResult,
  RazorpaySubscriptionEntity,
  VerifySubscriptionPaymentResult,
} from "@/types/billing";

const INVALID_PLAN_ERROR = "Choose the monthly or yearly plan.";
const BILLING_UNAVAILABLE_ERROR = "Billing isn't available yet.";
const ALREADY_PRO_ERROR = "You already have Pro.";
const PAYMENT_PROCESSING_ERROR =
  "Your last payment is still being processed. Refresh the page in a minute.";
const CHECKOUT_CONFLICT_ERROR = "Checkout was started somewhere else. Please try again.";
const INVALID_PAYMENT_ERROR = "We couldn't verify your payment.";
const PAYMENT_MISMATCH_ERROR = "This payment doesn't match your subscription.";
const NO_SUBSCRIPTION_ERROR = "You don't have an active subscription to cancel.";
const ALREADY_CANCELLING_ERROR = "Your subscription is already set to cancel.";

// Statuses Razorpay can charge again, so the only ones a user can cancel
const CANCELLABLE_STATUSES: ReadonlySet<SubscriptionStatus> = new Set(["ACTIVE", "PENDING", "HALTED"]);

// Deals with an unpaid subscription left over from an earlier checkout. Returns an error to stop at,
// or null to go ahead with a new subscription.
async function clearLeftoverSubscription(subscriptionId: string, now: Date): Promise<string | null> {
  const razorpay = getRazorpay();
  let leftover;
  try {
    leftover = toSubscriptionEntity(await razorpay.subscriptions.fetch(subscriptionId));
  } catch (error) {
    if (isRazorpayNotFoundError(error)) return null;
    throw error;
  }

  const action = getLeftoverSubscriptionAction(leftover.status);
  if (action === "ignore") return null;
  if (action === "cancel") {
    // Another request (a second tab) may cancel the same leftover first; that's fine as it has ended
    await cancelSubscriptionNow(subscriptionId);
    return null;
  }

  // Paid for in another tab but not verified yet: save it rather than start a second subscription
  const synced = await syncSubscription(leftover, now);
  return synced?.isPro ? ALREADY_PRO_ERROR : PAYMENT_PROCESSING_ERROR;
}

// A halted subscription is still live at Razorpay and can start charging again, so it's cancelled before
// the user subscribes again. Returns an error to stop at, or null to go ahead with a new subscription.
async function endHaltedSubscription(subscriptionId: string, now: Date): Promise<string | null> {
  let latest;
  try {
    latest = toSubscriptionEntity(await getRazorpay().subscriptions.fetch(subscriptionId));
  } catch (error) {
    if (isRazorpayNotFoundError(error)) return null;
    throw error;
  }

  // A later charge may have gone through without its webhook arriving: never cancel a paid subscription
  const synced = await syncSubscription(latest, now);
  if (!synced) return CHECKOUT_CONFLICT_ERROR;
  if (synced.isPro) return ALREADY_PRO_ERROR;

  await cancelSubscriptionNow(subscriptionId);
  // Saved here rather than left to the webhook, which could change the status in the middle of checkout
  const ended = await syncSubscription({ ...latest, status: "cancelled" }, now);
  return ended ? null : CHECKOUT_CONFLICT_ERROR;
}

async function cancelQuietly(subscriptionId: string): Promise<void> {
  try {
    await getRazorpay().subscriptions.cancel(subscriptionId, false);
  } catch (error) {
    console.error(`Failed to cancel unused subscription ${subscriptionId}:`, error);
  }
}

async function startSubscription(userId: string, plan: BillingPlan): Promise<CreateSubscriptionResult> {
  let state = await getSubscriptionState(userId);
  if (!state) return { success: false, error: SIGNED_OUT_ERROR };

  const now = new Date();
  if (computeIsPro(state.subscriptionStatus, state.currentPeriodEnd, now, state.cancelAtPeriodEnd)) {
    return { success: false, error: ALREADY_PRO_ERROR };
  }

  if (state.subscriptionStatus === "CREATED" && state.razorpaySubscriptionId) {
    const stopError = await clearLeftoverSubscription(state.razorpaySubscriptionId, now);
    if (stopError) return { success: false, error: stopError };
  }

  if (state.subscriptionStatus === "HALTED" && state.razorpaySubscriptionId) {
    const stopError = await endHaltedSubscription(state.razorpaySubscriptionId, now);
    if (stopError) return { success: false, error: stopError };
    // Ending it changed the saved status, which saving the new subscription below has to match
    state = await getSubscriptionState(userId);
    if (!state) return { success: false, error: SIGNED_OUT_ERROR };
  }

  const subscription = await getRazorpay().subscriptions.create({
    plan_id: getBillingPlanId(plan),
    total_count: SUBSCRIPTION_TOTAL_COUNT[plan],
    customer_notify: true,
    notes: { userId },
  });

  // Matching what was read above means two clicks or two tabs can't both save a subscription
  const saved = await saveCreatedSubscription(userId, state, { id: subscription.id, plan });
  if (!saved) {
    await cancelQuietly(subscription.id);
    return { success: false, error: CHECKOUT_CONFLICT_ERROR };
  }

  return { success: true, data: { subscriptionId: subscription.id } };
}

export async function createSubscription(data: unknown): Promise<CreateSubscriptionResult> {
  const parsed = createSubscriptionSchema.safeParse(data);
  if (!parsed.success) return { success: false, error: INVALID_PLAN_ERROR };
  if (!isBillingEnabled()) return { success: false, error: BILLING_UNAVAILABLE_ERROR };

  try {
    const userId = await getUserId();
    if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

    const limit = await checkRateLimit("billing", userId);
    if (!limit.success) {
      return { success: false, error: rateLimitMessage(limit.reset), rateLimited: true };
    }

    return await startSubscription(userId, parsed.data.plan);
  } catch (error) {
    console.error("Create subscription failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

// For a subscription whose renewal failed: the new period isn't paid for, so there's nothing to wait for.
// Ending it now also stops Razorpay's retries, which could otherwise charge a user who has left or
// subscribed again.
async function cancelUnpaidRenewal(
  subscription: RazorpaySubscriptionEntity,
): Promise<CancelSubscriptionResult> {
  await cancelSubscriptionNow(subscription.id);
  const synced = await syncSubscription({ ...subscription, status: "cancelled" });
  if (!synced) return { success: false, error: GENERIC_ERROR };
  return { success: true, data: { currentPeriodEnd: synced.currentPeriodEnd?.toISOString() ?? null } };
}

async function scheduleCancellation(userId: string): Promise<CancelSubscriptionResult> {
  const state = await getSubscriptionState(userId);
  if (!state) return { success: false, error: SIGNED_OUT_ERROR };

  const subscriptionId = state.razorpaySubscriptionId;
  if (!subscriptionId || !CANCELLABLE_STATUSES.has(state.subscriptionStatus)) {
    return { success: false, error: NO_SUBSCRIPTION_ERROR };
  }
  if (state.cancelAtPeriodEnd) return { success: false, error: ALREADY_CANCELLING_ERROR };
  let { currentPeriodEnd } = state;

  if (state.subscriptionStatus !== "ACTIVE") {
    const latest = toSubscriptionEntity(await getRazorpay().subscriptions.fetch(subscriptionId));
    const synced = await syncSubscription(latest);
    if (!synced) return { success: false, error: GENERIC_ERROR };
    if (synced.status !== "ACTIVE") return cancelUnpaidRenewal(latest);
    // A later charge has gone through, so there is a paid period to finish
    currentPeriodEnd = synced.currentPeriodEnd;
  }

  // Razorpay keeps the subscription active until the cycle ends, then sends subscription.cancelled
  await getRazorpay().subscriptions.cancel(subscriptionId, true);

  if (!(await markCancelAtPeriodEnd(userId, subscriptionId))) {
    console.error(`Subscription ${subscriptionId} was cancelled but no longer belongs to user ${userId}`);
    return { success: false, error: GENERIC_ERROR };
  }

  return { success: true, data: { currentPeriodEnd: currentPeriodEnd?.toISOString() ?? null } };
}

// Cancels at the end of the current period, so the user keeps Pro until then, or right away when the
// current period's payment failed. Nothing is refunded.
export async function cancelSubscription(): Promise<CancelSubscriptionResult> {
  try {
    const userId = await getUserId();
    if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

    const limit = await checkRateLimit("billing", userId);
    if (!limit.success) {
      return { success: false, error: rateLimitMessage(limit.reset), rateLimited: true };
    }

    return await scheduleCancellation(userId);
  } catch (error) {
    console.error("Cancel subscription failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

export async function verifySubscriptionPayment(
  data: unknown,
): Promise<VerifySubscriptionPaymentResult> {
  const parsed = verifySubscriptionPaymentSchema.safeParse(data);
  if (!parsed.success) return { success: false, error: INVALID_PAYMENT_ERROR };

  try {
    const userId = await getUserId();
    if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

    const { subscriptionId } = parsed.data;
    const state = await getSubscriptionState(userId);
    if (!state) return { success: false, error: SIGNED_OUT_ERROR };
    if (state.razorpaySubscriptionId !== subscriptionId) {
      return { success: false, error: PAYMENT_MISMATCH_ERROR };
    }

    if (!verifySubscriptionSignature(parsed.data)) {
      return { success: false, error: INVALID_PAYMENT_ERROR };
    }

    // Razorpay is the source of truth, so save what it reports rather than trust the client
    const subscription = await getRazorpay().subscriptions.fetch(subscriptionId);
    const synced = await syncSubscription(toSubscriptionEntity(subscription));
    if (!synced) return { success: false, error: GENERIC_ERROR };

    return { success: true, data: { isPro: synced.isPro, status: synced.status } };
  } catch (error) {
    console.error("Verify subscription payment failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}
