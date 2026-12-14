import { validateWebhookSignature } from "razorpay/dist/utils/razorpay-utils";
import { toSubscriptionEntity } from "@/lib/billing/subscriptions";
import { syncSubscription } from "@/lib/db/billing";
import { isWebhookEventProcessed, recordWebhookEvent } from "@/lib/db/webhook-events";
import { getRazorpay } from "@/lib/razorpay";
import type { RazorpayWebhookPayload, WebhookEventResult } from "@/types/billing";

const HANDLED_EVENTS: ReadonlySet<string> = new Set([
  "subscription.authenticated",
  "subscription.activated",
  "subscription.charged",
  "subscription.pending",
  "subscription.halted",
  "subscription.cancelled",
  "subscription.completed",
  "subscription.updated",
  "subscription.paused",
  "subscription.resumed",
]);

// Checks the x-razorpay-signature header against the exact raw body. Never throws: a missing
// signature or secret, or anything the SDK rejects, counts as invalid.
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!signature || !secret) return false;
  try {
    return validateWebhookSignature(rawBody, signature, secret);
  } catch {
    return false;
  }
}

export function isRazorpayWebhookPayload(value: unknown): value is RazorpayWebhookPayload {
  return typeof value === "object" && value !== null && "event" in value && typeof value.event === "string";
}

function getSubscriptionId(payload: RazorpayWebhookPayload): string | null {
  const id = payload.payload?.subscription?.entity?.id;
  return typeof id === "string" && id !== "" ? id : null;
}

// Syncs the subscription an event is about. Events can arrive out of order, so the subscription is
// re-fetched from Razorpay rather than read from the payload. The event is recorded only after the sync
// succeeds: if anything throws, the error reaches the route, which answers 500 so Razorpay retries.
export async function handleRazorpayEvent(
  eventId: string,
  payload: RazorpayWebhookPayload,
): Promise<WebhookEventResult> {
  const { event } = payload;
  if (!HANDLED_EVENTS.has(event)) {
    console.info(`Ignored Razorpay webhook event ${event} (${eventId})`);
    return "ignored";
  }

  const subscriptionId = getSubscriptionId(payload);
  if (!subscriptionId) {
    console.error(`Razorpay webhook event ${event} (${eventId}) has no subscription ID`);
    return "ignored";
  }

  if (await isWebhookEventProcessed(eventId)) return "duplicate";

  const subscription = await getRazorpay().subscriptions.fetch(subscriptionId);
  const synced = await syncSubscription(toSubscriptionEntity(subscription));
  if (!synced) {
    // Recorded anyway, so Razorpay stops retrying an event no user can be matched to
    console.warn(`No user to sync for subscription ${subscriptionId} (event ${event}, ${eventId})`);
  }

  await recordWebhookEvent(eventId, event);
  return "handled";
}
