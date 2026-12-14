import { getLeftoverSubscriptionAction } from "@/lib/billing/subscriptions";
import { getRazorpay } from "@/lib/razorpay";

// Cancels a subscription right away. If Razorpay refuses because the subscription has already ended
// (cancelled in another tab, or completed), that counts as done; any other failure is thrown.
export async function cancelSubscriptionNow(subscriptionId: string): Promise<void> {
  const razorpay = getRazorpay();
  try {
    await razorpay.subscriptions.cancel(subscriptionId, false);
  } catch (error) {
    const latest = await razorpay.subscriptions.fetch(subscriptionId);
    if (getLeftoverSubscriptionAction(latest.status) !== "ignore") throw error;
  }
}
