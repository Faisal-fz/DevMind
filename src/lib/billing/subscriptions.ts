import type { RazorpaySubscriptionEntity } from "@/types/billing";

interface RazorpaySubscriptionLike {
  id: string;
  plan_id: string;
  status: string;
  current_end?: number | null;
  notes?: unknown;
}

// Narrows a subscription from the Razorpay SDK to the fields billing sync reads
export function toSubscriptionEntity(subscription: RazorpaySubscriptionLike): RazorpaySubscriptionEntity {
  const { notes } = subscription;
  return {
    id: subscription.id,
    plan_id: subscription.plan_id,
    status: subscription.status,
    current_end: subscription.current_end ?? null,
    notes: Array.isArray(notes) || (typeof notes === "object" && notes !== null)
      ? (notes as RazorpaySubscriptionEntity["notes"])
      : null,
  };
}

function getStatusCode(error: unknown): number | null {
  if (typeof error !== "object" || error === null || !("statusCode" in error)) return null;
  const code = Number(error.statusCode);
  return Number.isFinite(code) ? code : null;
}

function getDescription(error: unknown): string {
  if (typeof error !== "object" || error === null || !("error" in error)) return "";
  const details = error.error;
  if (typeof details !== "object" || details === null || !("description" in details)) return "";
  return typeof details.description === "string" ? details.description : "";
}

// Razorpay answers an unknown ID with a 400 "The id provided does not exist" rather than a 404
export function isRazorpayNotFoundError(error: unknown): boolean {
  const statusCode = getStatusCode(error);
  if (statusCode === 404) return true;
  return statusCode === 400 && /does not exist/i.test(getDescription(error));
}

// What to do with the unpaid subscription a user left behind before starting a new checkout:
// "cancel" one nobody has paid for, "ignore" one that has already ended, and "keep" one that has been paid
// for (its payment may not have been verified yet), so it's never cancelled or replaced by mistake
export type LeftoverSubscriptionAction = "cancel" | "ignore" | "keep";

const ENDED_STATUSES: ReadonlySet<string> = new Set(["cancelled", "expired", "completed"]);

export function getLeftoverSubscriptionAction(razorpayStatus: string): LeftoverSubscriptionAction {
  if (razorpayStatus === "created") return "cancel";
  if (ENDED_STATUSES.has(razorpayStatus)) return "ignore";
  return "keep";
}
