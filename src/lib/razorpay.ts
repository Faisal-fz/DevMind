import "server-only";
import Razorpay from "razorpay";
import { validatePaymentVerification } from "razorpay/dist/utils/razorpay-utils";

// The SDK sets no timeout of its own, so a stuck request would hang until the function is stopped
const REQUEST_TIMEOUT_MS = 10_000;
// Razorpay gives up on a webhook delivery after 5 seconds, so leave time for the database as well
const WEBHOOK_REQUEST_TIMEOUT_MS = 3_000;

let client: Razorpay | undefined;
let webhookClient: Razorpay | undefined;

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

function createClient(timeoutMs: number): Razorpay {
  const razorpay = new Razorpay({
    key_id: getRequiredEnv("RAZORPAY_KEY_ID"),
    key_secret: getRequiredEnv("RAZORPAY_KEY_SECRET"),
  });
  // The SDK has no timeout option, and its types leave out the axios instance it sends requests with
  const { rq } = razorpay.api as unknown as { rq: { defaults: { timeout?: number } } };
  rq.defaults.timeout = timeoutMs;
  return razorpay;
}

export function getRazorpay(): Razorpay {
  client ??= createClient(REQUEST_TIMEOUT_MS);
  return client;
}

// For everything the webhook route calls, which has to answer quickly; Razorpay retries when it fails
export function getWebhookRazorpay(): Razorpay {
  webhookClient ??= createClient(WEBHOOK_REQUEST_TIMEOUT_MS);
  return webhookClient;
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
