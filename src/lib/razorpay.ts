import "server-only";
import Razorpay from "razorpay";
import { validatePaymentVerification } from "razorpay/dist/utils/razorpay-utils";

let client: Razorpay | undefined;

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export function getRazorpay(): Razorpay {
  client ??= new Razorpay({
    key_id: getRequiredEnv("RAZORPAY_KEY_ID"),
    key_secret: getRequiredEnv("RAZORPAY_KEY_SECRET"),
  });
  return client;
}

export interface SubscriptionPaymentProof {
  subscriptionId: string;
  paymentId: string;
  signature: string;
}

// Checks the signature Checkout returns after a subscription payment, so the key secret stays in this file
export function verifySubscriptionSignature({
  subscriptionId,
  paymentId,
  signature,
}: SubscriptionPaymentProof): boolean {
  return validatePaymentVerification(
    { subscription_id: subscriptionId, payment_id: paymentId },
    signature,
    getRequiredEnv("RAZORPAY_KEY_SECRET"),
  );
}
