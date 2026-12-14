# Billing — Razorpay Subscriptions (Master Spec)

DevMind Pro is sold as auto-renewing Razorpay Subscriptions, billed in INR, in 5 phases. Each phase gets its own `feature/<name>` branch and its own entry in `context/current-feature.md`, and must pass `npm run test:run` and `npm run build` before it is merged.

## Decisions

- **Provider:** Razorpay (Subscriptions API + Razorpay Checkout). It replaces the Stripe plan in `project-overview.md`.
- **Prices:** ₹699/month and ₹5,999/year (12 × ₹699 = ₹8,388, so yearly saves about 28%). Only INR for now.
- **Plans:** created once in the Razorpay dashboard (Test and Live mode), never from code. Their IDs go in `RAZORPAY_PLAN_ID_MONTHLY` and `RAZORPAY_PLAN_ID_YEARLY`. The amount in each Razorpay plan must match `BILLING_PLANS`.
- **Source of truth:** Razorpay. The webhook and `syncSubscription` keep the database in step. `verifySubscriptionPayment` only exists so Pro shows up right after checkout.
- **Cancelling:** at the end of the billing cycle, so the user keeps Pro until `currentPeriodEnd`.
- **`isPro`:** a cached flag that only `syncSubscription` writes. It isn't cleared when a period runs out with no webhook, so access checks (Phase 5) must use `hasProAccess()`, never `isPro` on its own.
- **Columns:** the unused `stripeCustomerId` is dropped, and `stripeSubscriptionId` is replaced by `razorpaySubscriptionId`. No Razorpay customer is created; the user is linked through `notes.userId` on the subscription.
- **Env vars:** read lazily where they're used (same pattern as `src/lib/r2.ts`), not validated up front. All of them are documented in `.env.example`.
- **Database:** develop on the Neon `development` branch. Run `prisma migrate deploy` on production before each phase with a migration is merged.
- **Out of scope:** switching between monthly and yearly, coupons and offers, GST invoices, refunds from the UI, proration, other currencies, and an invoice list in settings.

## Razorpay status mapping

| Razorpay status | `SubscriptionStatus` | Pro access |
| --- | --- | --- |
| `created` | `CREATED` | no |
| `authenticated` | `CREATED` | no (wait for `active`) |
| `active` | `ACTIVE` | yes |
| `pending` | `PENDING` | yes (Razorpay is retrying the charge) |
| `halted` | `HALTED` | until `currentPeriodEnd` |
| `paused` | `HALTED` | until `currentPeriodEnd` (the app never pauses) |
| `cancelled` | `CANCELLED` | until `currentPeriodEnd` |
| `completed` | `COMPLETED` | until `currentPeriodEnd` |
| `expired` | `NONE` | no (never authorized) |
| anything else | `NONE` (logged) | no |

## Phase 1 — Billing foundation (`feature/billing-foundation`)

- Migration `razorpay_billing`: drop `stripeCustomerId`, replace `stripeSubscriptionId` with `razorpaySubscriptionId String? @unique`, and add `subscriptionStatus SubscriptionStatus @default(NONE)`, `subscriptionPlan BillingPlan?` and `currentPeriodEnd DateTime?`. New enums `SubscriptionStatus` (`NONE | CREATED | ACTIVE | PENDING | HALTED | CANCELLED | COMPLETED`) and `BillingPlan` (`MONTHLY | YEARLY`).
- `src/lib/constants/billing.ts`: `BILLING_PLANS` (label, price in INR, interval, plan ID env var name).
- `src/lib/billing/plans.ts`: `getBillingPlanByPlanId(planId)` reads the plan ID env vars.
- `src/lib/billing/status.ts`: `mapRazorpayStatus(status)` (table above) and `computeIsPro(status, currentPeriodEnd, now)`.
- `src/types/billing.ts`: a narrowed `RazorpaySubscriptionEntity` (no `any`) and `SyncedSubscription`.
- `src/lib/db/billing.ts`: `syncSubscription(entity, now)` finds the user by `razorpaySubscriptionId`, or by `notes.userId` if that user has no subscription saved yet, then writes the ID, status, plan, `currentPeriodEnd` and `isPro`. It returns `null` for an unknown user.
- `.env.example` gets `RAZORPAY_PLAN_ID_MONTHLY` and `RAZORPAY_PLAN_ID_YEARLY`. `project-overview.md` is updated for Razorpay.
- Tests for the status mapping, `computeIsPro`, the plan lookup and `syncSubscription`.
- No UI, so there's nothing to check in the browser.

## Phase 2 — Checkout (`feature/billing-checkout`)

- Install `razorpay` and `server-only`. `src/lib/razorpay.ts`: a lazy, server-only client (`getRazorpay()`).
- `SUBSCRIPTION_TOTAL_COUNT` in `src/lib/constants/billing.ts` (the number of billing cycles Razorpay requires). Choose the values and check Razorpay's maximum.
- `createSubscription({ plan })` in `src/actions/billing.ts`:
  - Validate with Zod, check the session, then rate limit (5/min per user).
  - Reject if the user already has Pro access.
  - Cancel any leftover `CREATED` subscription at Razorpay.
  - Call `subscriptions.create({ plan_id, total_count, customer_notify: true, notes: { userId } })`.
  - Save the ID and the `CREATED` status with a conditional `updateMany` (where the status is still the same), so two requests at once can't both create subscriptions.
  - Return `{ success, data: { subscriptionId } }`.
- `verifySubscriptionPayment({ paymentId, subscriptionId, signature })`:
  - Validate, check the session, and check the subscription belongs to the session user.
  - Call `validatePaymentVerification({ subscription_id, payment_id }, signature, RAZORPAY_KEY_SECRET)`.
  - Fetch the subscription from Razorpay, then call `syncSubscription`.
  - Return `{ success, data: { isPro, status } }`.
- `src/components/billing/CheckoutButton.tsx` (client):
  - Load `checkout.js` with `next/script`, call `createSubscription`, then open Checkout with `subscription_id`, prefilled with the user's name and email, using a dark theme.
  - On success, call `verifySubscriptionPayment`, show a toast and call `router.refresh()`.
  - Show toasts for `payment.failed` and for closing the modal. Disable the button while pending.
- Signed-in upgrade UI on a new **Billing** section of `/settings` (plan picker + `CheckoutButton`). This keeps the homepage static.
- Homepage pricing cards show INR prices from `BILLING_PLANS`. "Get Pro" links to `/register` for visitors, and the settings page handles signed-in users. `/register` gains no new parameters.
- `.env.example` and `.env`: `NEXT_PUBLIC_RAZORPAY_KEY_ID`.
- Tests for both actions: validation failure, no session, already Pro, a stale `CREATED` subscription gets cancelled, Razorpay API error, bad signature, subscription owned by another user, success.

## Phase 3 — Webhook (`feature/billing-webhook`)

- Migration `add_webhook_events`: model `WebhookEvent` (table `webhook_events`) with `id` (the Razorpay event ID, PK), `event` and `processedAt DateTime @default(now())`.
- `src/app/api/webhooks/razorpay/route.ts` (POST, Node runtime):
  - Read the raw body with `req.text()` and verify it with `validateWebhookSignature(rawBody, x-razorpay-signature, RAZORPAY_WEBHOOK_SECRET)`. Return 400 on failure.
  - The route isn't under the `proxy.ts` matcher, so no proxy change is needed.
- `src/lib/billing/webhook.ts`, `handleRazorpayEvent(eventId, event)`:
  - Return straight away for an event ID that is already recorded.
  - For the `subscription.*` events (`authenticated`, `activated`, `charged`, `pending`, `halted`, `cancelled`, `completed`, `updated`, `paused`, `resumed`), **re-fetch the subscription from Razorpay**, call `syncSubscription`, then record the event ID. If the sync throws, the event isn't recorded, so Razorpay retries it.
  - Log other events and return 200 for them.
- Check in the Razorpay dashboard that webhooks send the `x-razorpay-event-id` header. If they don't, use a hash of the raw body as the ID.
- Responses use the shared `errorResponse` helper and never leak internals.
- Tests: valid event, duplicate event ID, bad signature, unhandled event, and a sync that throws (event not recorded).

## Phase 4 — Manage billing (`feature/billing-settings`)

- Migration `add_cancel_at_period_end`: `cancelAtPeriodEnd Boolean @default(false)`.
  - `cancelSubscription` sets it.
  - `createSubscription` clears it.
  - Leave `syncSubscription` alone until the subscription entity is confirmed to show a scheduled cancellation.
- `getBillingSummary(userId)` query (owner-scoped).
- The `/settings` Billing section shows:
  - the plan, a status badge, and "renews on" or "Pro until" with `currentPeriodEnd`
  - a "Cancels at period end" notice
  - for `HALTED`: "Payment failed, update your payment method", linking to the subscription's `short_url`
  - `CheckoutButton` again once access has ended
- `cancelSubscription()` action:
  - Check the session, rate limit, then confirm in an AlertDialog.
  - Call `subscriptions.cancel(id, { cancel_at_cycle_end: true })`.
  - The user keeps Pro until `currentPeriodEnd`.
- Deleting an account cancels any live subscription immediately (`cancel_at_cycle_end: false`) before the user is deleted.
- Tests: `cancelSubscription` (no session, no subscription, already cancelled, Razorpay error, success), plus updated `deleteAccount` tests.

## Phase 5 — Pro gating (`feature/pro-gating`)

- `PRO_GATING_ENABLED` env var (default `false`), read by `isGatingEnabled()`. When it's off nothing is blocked, so development stays as it is.
- `FREE_LIMITS = { items: 50, collections: 3 }` in `src/lib/constants/billing.ts`.
- `src/lib/billing/access.ts`: `hasProAccess(user)` is true when `isPro && (currentPeriodEnd === null || currentPeriodEnd > now)`.
- `src/lib/billing/limits.ts`: `canCreateItem(userId)` and `canCreateCollection(userId)` (owner-scoped counts against `FREE_LIMITS`, using `session.user.id` only and never the demo user), and `canUploadFiles(user)` (Pro only).
- Enforce the limits in `createItem`, `createCollection` and `POST /api/upload`.
  - The actions return `{ success: false, error: "<message>", upgradeRequired: true }`, following the `rateLimited` pattern.
  - The route returns 403.
- UI:
  - an upgrade toast linking to `/settings` when `upgradeRequired` comes back
  - a usage meter ("32 / 50 items") on `/profile`
  - File and Image locked in the New Item type picker for free users
- Data already saved stays readable after a downgrade. Only creating new items over the limit is blocked.
- Tests: the limit helpers (under, at and over the limit; Pro bypass; gating off), plus updated create-action and upload-route tests.

## Testing and go-live

- **Local webhooks (Phases 2–4):** use ngrok against the Neon `development` branch.
- **Before production:** test on a Vercel Preview deployment with Preview-only env vars and Deployment Protection bypass for the webhook URL.
- **Manual QA (from Phase 3 on):**
  - subscribe successfully
  - a failed payment
  - closing Checkout
  - closing the tab right after paying (the webhook alone grants Pro)
  - a duplicate webhook delivery
  - cancelling, then keeping access until the period ends
  - "Get Pro" while signed out
- **Go-live:**
  - Razorpay KYC approved, with live keys and live plans
  - live webhook pointed at the production domain
  - `prisma migrate deploy` run on production
  - `PRO_GATING_ENABLED=true` in Production only
