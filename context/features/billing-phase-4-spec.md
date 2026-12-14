# Billing Phase 4 - Manage Billing

## Overview

Phase 4 of 5 for Razorpay subscriptions. Pro users can see and manage their subscription in the `/settings` Billing section. They can cancel at the end of the current period and keep Pro until then. Users whose payment failed are told how to fix it, and users whose access ended can subscribe again. Deleting an account cancels its subscription. Branch: `feature/billing-settings`.

## Requirements

- Migration `add_cancel_at_period_end`: `cancelAtPeriodEnd Boolean @default(false)` on `User`
  - `cancelSubscription` sets it to true.
  - `createSubscription` sets it to false.
  - `syncSubscription` sets it to false once the status is `CANCELLED` or `COMPLETED`. Leave it alone otherwise, unless the subscription entity turns out to show a scheduled cancellation (check this first).
- `getBillingSummary` also returns `cancelAtPeriodEnd` and the subscription's `shortUrl`. `shortUrl` is fetched from Razorpay only when the status is `HALTED`.
- `cancelSubscription()` server action in `src/actions/billing.ts`:
  1. Check the session, then rate limit with the `billing` limit.
  2. Return an error if there's no `ACTIVE` or `PENDING` subscription, or if a cancellation is already scheduled.
  3. Call `subscriptions.cancel(id, { cancel_at_cycle_end: true })`.
  4. Set `cancelAtPeriodEnd = true`. The user keeps Pro until `currentPeriodEnd`.
  5. Return `{ success, data: { currentPeriodEnd } }`.
- Billing section on `/settings`:
  - `ACTIVE`: plan, "Renews on <date>" and a "Cancel subscription" button.
  - `ACTIVE` with a cancellation scheduled: "Cancels on <date>. You keep Pro until then." No cancel button.
  - `PENDING`: "Payment is being retried" notice.
  - `HALTED`: "Payment failed, update your payment method" with a link to the Razorpay `short_url` (opens in a new tab).
  - `CANCELLED` or `COMPLETED` while the period is still running: "Pro until <date>".
  - After access ends, or with no subscription: the plan picker and `CheckoutButton` from Phase 2.
  - The status badge uses the existing shadcn `Badge`.
- `CancelSubscriptionDialog` (shadcn AlertDialog):
  - Explains that Pro lasts until `currentPeriodEnd` and that nothing is refunded.
  - Can't be dismissed while cancelling.
  - Shows a Sonner toast, then calls `router.refresh()`.
- Delete account (`deleteAccount` in `src/actions/profile.ts`):
  - Before deleting the user, cancel any `CREATED`, `ACTIVE`, `PENDING` or `HALTED` subscription immediately (`cancel_at_cycle_end: false`).
  - If Razorpay fails, stop and return an error, so the user is never deleted while still being billed.

## Files to Create

1. `prisma/migrations/<timestamp>_add_cancel_at_period_end/migration.sql`
2. `src/components/billing/CancelSubscriptionDialog.tsx`
3. `src/components/billing/BillingStatusBadge.tsx`

## Files to Modify

1. `prisma/schema.prisma` - `cancelAtPeriodEnd`
2. `src/actions/billing.ts` - `cancelSubscription`. Also, `createSubscription` resets `cancelAtPeriodEnd`.
3. `src/lib/db/billing.ts` - `getBillingSummary` fields, the cancel query, and the `syncSubscription` reset
4. `src/types/billing.ts` - summary and result types
5. `src/components/settings/BillingSection.tsx` - the states above
6. `src/actions/profile.ts` - cancel before deleting the account
7. `context/project-overview.md` - schema

## Testing

Mock Prisma, `@/auth`, the rate limiter and `@/lib/razorpay`:

- `cancelSubscription`: no session, rate limited, no subscription, already scheduled to cancel, already cancelled, Razorpay error, success
- `deleteAccount`:
  - a live subscription is cancelled immediately first
  - a Razorpay failure stops the deletion
  - no subscription (no Razorpay call)
  - the existing cases still pass
- `syncSubscription` resets `cancelAtPeriodEnd` for `CANCELLED`/`COMPLETED`
- `getBillingSummary` with and without a halted subscription

Browser check in Razorpay Test mode:

- cancel, then the "Cancels on" notice
- Pro stays on until the period ends
- the halted message (can be faked on the dev database by setting the status)
- subscribing again after access ends
- deleting an account with a live subscription

## Key Gotchas

Use Context7 to check the current `razorpay` Node SDK API before building.

- With `cancel_at_cycle_end: true` the subscription stays `active` at Razorpay until the cycle ends. Only then does a `subscription.cancelled` webhook arrive.
- A user can't resubscribe while a cancellation is scheduled, because they still have Pro. Show the "Cancels on" notice instead of a checkout button.
- Account deletion cancels immediately (`cancel_at_cycle_end: false`). Refunds are out of scope.

## Out of Scope

- Resuming a cancelled subscription, switching plans, refunds, an invoice list, GST invoices
- Pro gating (Phase 5)

## References

- @context/features/billing-master-spec.md
- @context/features/billing-phase-2-spec.md
- @context/features/billing-phase-3-spec.md
- @src/components/settings/DeleteAccountDialog.tsx
- @src/actions/profile.ts
