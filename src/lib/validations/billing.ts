import { z } from "zod";

// Razorpay IDs and signatures are short; the cap only stops oversized input
const RAZORPAY_VALUE_MAX = 200;

const razorpayValue = z.string().trim().min(1).max(RAZORPAY_VALUE_MAX);

export const createSubscriptionSchema = z.object({
  plan: z.enum(["MONTHLY", "YEARLY"]),
});

export const verifySubscriptionPaymentSchema = z.object({
  paymentId: razorpayValue,
  subscriptionId: razorpayValue,
  signature: razorpayValue,
});

export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;
export type VerifySubscriptionPaymentInput = z.infer<typeof verifySubscriptionPaymentSchema>;
