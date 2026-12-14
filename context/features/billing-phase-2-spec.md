# Billing Phase 2 - Checkout

## Overview

Phase 2 of 5 for Razorpay subscriptions. Signed-in users can subscribe to Pro (₹699/month or ₹5,999/year) from a new Billing section on `/settings`, using Razorpay Checkout. Right after a successful payment the app verifies the payment signature, fetches the subscription from Razorpay and saves it with `syncSubscription`, so Pro shows up straight away. The homepage pricing cards switch to INR. Branch: `feature/billing-checkout`.

## Requirements

- Install `razorpay` and `server-only`
- `getRazorpay()` in `src/lib/razorpay.ts`: a lazy, server-only Razorpay client, following the pattern in `src/lib/r2.ts`. It throws a clear error when `RAZORPAY_KEY_ID` or `RAZORPAY_KEY_SECRET` is missing.
- `SUBSCRIPTION_TOTAL_COUNT` in `src/lib/constants/billing.ts` sets the number of billing cycles per plan, which Razorpay requires. The defaults are `MONTHLY: 120` and `YEARLY: 10`; check them against Razorpay's maximum before building.
- `getBillingPlanId(plan)` in `src/lib/billing/plans.ts` returns the Razorpay plan ID for a plan, or throws when its env var is missing
- `createSubscriptionSchema` in `src/lib/validations/billing.ts`: `{ plan: "MONTHLY" | "YEARLY" }`
- `createSubscription({ plan })` server action in `src/actions/billing.ts`:
  1. Validate with Zod, check the session, then rate limit with a new `billing` limit (5 per minute per user).
  2. Load the user's billing fields. If `computeIsPro(status, currentPeriodEnd, now)` is true, return "You already have Pro."
  3. If the user has a `CREATED` subscription, cancel it at Razorpay first. If it's already cancelled or can't be found there, carry on.
  4. Call `subscriptions.create({ plan_id, total_count, customer_notify: true, notes: { userId } })`.
  5. Save the new ID with `subscriptionStatus = CREATED`, `subscriptionPlan`, `currentPeriodEnd = null` and `isPro = false`, using a conditional `updateMany` that matches the subscription ID and status read in step 2.
  6. If that update matches nothing (a second request got there first), cancel the subscription just created and return an error.
  7. Return `{ success, data: { subscriptionId } }`.
- `verifySubscriptionPayment({ paymentId, subscriptionId, signature })` server action:
  1. Validate with Zod, check the session, and check that `subscriptionId` is the session user's saved subscription.
  2. Call `validatePaymentVerification({ subscription_id, payment_id }, signature, RAZORPAY_KEY_SECRET)`. Return an error on failure.
  3. Fetch the subscription from Razorpay, then call `syncSubscription`.
  4. Return `{ success, data: { isPro, status } }`.
- `BillingResult` types in `src/types/billing.ts`, using the `{ success, data, error, rateLimited? }` pattern
- `getBillingSummary(userId)` query in `src/lib/db/billing.ts` (owner-scoped): status, plan, `currentPeriodEnd`, `isPro`. Used by the settings section.
- `BillingSection` in `src/components/settings/` (server), at the top of `/settings` above Editor Preferences:
  - Free users get a monthly/yearly plan picker with INR prices from `BILLING_PLANS`, plus `CheckoutButton`.
  - Pro users get their plan, status and "Renews on" or "Pro until" with `currentPeriodEnd`. Managing billing comes in Phase 4.
- `CheckoutButton` in `src/components/billing/CheckoutButton.tsx` (client):
  - Load `https://checkout.razorpay.com/v1/checkout.js` with `next/script`.
  - On click, call `createSubscription`, then open Checkout with `key` (from `NEXT_PUBLIC_RAZORPAY_KEY_ID`) and `subscription_id`. Prefill the user's name and email, and use a theme color that matches the app.
  - The `handler` calls `verifySubscriptionPayment`, shows a Sonner toast ("Welcome to Pro") and calls `router.refresh()`.
  - Show toasts for `payment.failed` and for closing the modal (`modal.ondismiss`). Rate limit errors use `useRateLimitToast`.
  - Disable the button while a request is pending (`useTransition`).
- Homepage pricing cards (`PricingCards`):
  - Prices come from `BILLING_PLANS`, shown as `₹699/month` and `₹5,999/year`; the yearly card shows the saving.
  - "Get Pro" still links to `/register`, and signed-in users upgrade from `/settings`. The homepage stays static.
  - Remove the "Goes to checkout once Stripe is set up" comment.

## Files to Create

1. `src/lib/razorpay.ts` - `getRazorpay()` client
2. `src/lib/validations/billing.ts` - `createSubscriptionSchema`, `verifySubscriptionPaymentSchema`
3. `src/actions/billing.ts` - `createSubscription`, `verifySubscriptionPayment`
4. `src/components/billing/CheckoutButton.tsx` - Razorpay Checkout button
5. `src/components/settings/BillingSection.tsx` - Billing section on `/settings`

## Files to Modify

1. `package.json` - `razorpay`, `server-only`
2. `src/lib/constants/billing.ts` - `SUBSCRIPTION_TOTAL_COUNT`
3. `src/lib/billing/plans.ts` - `getBillingPlanId`
4. `src/lib/db/billing.ts` - `getBillingSummary`, plus the queries the actions need
5. `src/lib/rate-limit.ts` - `billing` limit
6. `src/types/billing.ts` - result types
7. `src/app/settings/page.tsx` - render `BillingSection`
8. `src/components/homepage/PricingCards.tsx` - INR prices

## Testing

Mock Prisma, `next/headers`, `@/auth`, the rate limiter and `@/lib/razorpay` (Razorpay must never be called for real):

- `createSubscription`: validation failure, no session, rate limited, already Pro, a stale `CREATED` subscription gets cancelled, a lost race (the new subscription is cancelled), Razorpay API error, success
- `verifySubscriptionPayment`: validation failure, no session, a subscription owned by another user, bad signature, Razorpay fetch error, success
- `getBillingPlanId`, `getBillingSummary` and the validation schemas

Browser check (Playwright or by hand) in Razorpay Test mode:

- successful subscribe with a test card or test UPI ID
- a failed payment
- closing Checkout
- the Billing section after paying
- INR prices on the homepage

## Key Gotchas

Use Context7 to check the current `razorpay` Node SDK API before building.

- `validatePaymentVerification` comes from `razorpay/dist/utils/razorpay-utils`.
- Checkout returns `razorpay_payment_id`, `razorpay_subscription_id` and `razorpay_signature`.
- Only `NEXT_PUBLIC_RAZORPAY_KEY_ID` may reach the browser. The key secret stays in server-only code.
- Razorpay sends `notes` as an empty array when there are none. `syncSubscription` already handles this.
- Without the webhook (Phase 3), closing the tab right after paying leaves the user without Pro until Phase 3 ships. That's acceptable for this phase.
- Two clicks or two tabs must not create two subscriptions. That's what the conditional `updateMany` and the cleanup after a lost race are for.

## Out of Scope (later phases)

- Webhook route and `WebhookEvent` (Phase 3)
- Cancelling, `cancelAtPeriodEnd`, the halted-payment message and cancelling on account deletion (Phase 4)
- Free limits and Pro gating (Phase 5)
- Plan switching, coupons, GST invoices and refunds

## References

- @context/features/billing-master-spec.md
- @context/features/billing-phase-1-spec.md
- @src/lib/db/billing.ts
- @src/lib/r2.ts
- @src/actions/editor-preferences.ts
