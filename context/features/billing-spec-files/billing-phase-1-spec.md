# Billing Phase 1 - Billing Foundation

## Overview

Phase 1 of 5 for Razorpay subscriptions. It adds the database fields and the server-side helpers that later phases build on: the plan constants, Razorpay status mapping and the `syncSubscription` query that copies a Razorpay subscription onto its user. There is no UI and there are no Razorpay API calls in this phase.

## Requirements

- Migration `razorpay_billing` on `User`:
  - Drop the unused `stripeCustomerId`.
  - Replace `stripeSubscriptionId` with `razorpaySubscriptionId String? @unique`.
  - Add `subscriptionStatus SubscriptionStatus @default(NONE)`, `subscriptionPlan BillingPlan?` and `currentPeriodEnd DateTime?`.
  - New enums `SubscriptionStatus` (`NONE | CREATED | ACTIVE | PENDING | HALTED | CANCELLED | COMPLETED`) and `BillingPlan` (`MONTHLY | YEARLY`).
- Keep `isPro` as a cached flag. `syncSubscription` is the only code that writes it.
- `BILLING_PLANS` holds each plan's label, its price in INR (₹699 monthly, ₹5,999 yearly), its interval, and the env var with its Razorpay plan ID.
- `getBillingPlanByPlanId(planId)` returns the plan for a Razorpay plan ID. It reads the env vars lazily and returns null for an unknown or unset ID.
- `mapRazorpayStatus(status)` follows the status table in the master spec. Unknown statuses become `NONE` and get logged.
- `computeIsPro(status, currentPeriodEnd, now)`:
  - `ACTIVE` and `PENDING` → Pro.
  - `HALTED`, `CANCELLED` and `COMPLETED` → Pro only while `currentPeriodEnd` is in the future.
  - Anything else → not Pro.
- `syncSubscription(entity, now)`:
  - Find the user by `razorpaySubscriptionId`. Otherwise use `notes.userId`, but only if that user has no subscription saved yet.
  - Write the subscription ID, status, plan, `currentPeriodEnd` and `isPro`. `currentPeriodEnd` comes from `current_end` (Unix seconds → Date) and is null when that's missing.
  - Use a conditional `updateMany`, so a subscription saved in the meantime isn't overwritten.
  - Return `null` for an unknown user or a lost race.
- Document `RAZORPAY_PLAN_ID_MONTHLY` and `RAZORPAY_PLAN_ID_YEARLY` in `.env.example`.
- Update `context/project-overview.md` for Razorpay: schema, tech stack and prices.

## Files to Create

1. `prisma/migrations/<timestamp>_razorpay_billing/migration.sql` - Schema migration
2. `src/lib/constants/billing.ts` - `BILLING_PLANS`
3. `src/lib/billing/plans.ts` - `getBillingPlanByPlanId`
4. `src/lib/billing/status.ts` - `mapRazorpayStatus`, `computeIsPro`
5. `src/types/billing.ts` - `RazorpaySubscriptionEntity` (narrowed, no `any`), `SyncedSubscription`
6. `src/lib/db/billing.ts` - `syncSubscription`

## Files to Modify

1. `prisma/schema.prisma` - User fields and the two enums
2. `.env.example` - Plan ID env vars
3. `context/project-overview.md` - Stripe → Razorpay

## Testing

Tests go next to the code, with Prisma mocked:

- `src/lib/billing/status.test.ts` - every Razorpay status, an unknown status, and `computeIsPro` for each status with a future, past and null period end
- `src/lib/billing/plans.test.ts` - monthly and yearly plans, an unknown ID, a missing ID, unset env vars
- `src/lib/db/billing.test.ts` - sync mapping for every status, the `notes.userId` fallback, a notes user who already has another subscription, an unknown user, bad notes (missing, an empty array, a non-string or empty `userId`), a lost race, missing `current_end`, an unknown plan ID

There's no UI, so there's nothing to check in the browser.

## Key Gotchas

- Razorpay sends `notes` as an empty array instead of an object when there are no notes.
- `current_end` is in Unix seconds and is null until the first charge.
- `isPro` isn't cleared when a period runs out with no webhook. From Phase 5 on, access checks must use `hasProAccess()`, not `isPro` on its own.
- Dropping the Stripe columns makes `prisma migrate dev` ask for confirmation, which can't be answered in a non-interactive shell. Generate the SQL with `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, save it as the migration, then apply it with `prisma migrate deploy`.
- Apply the migration to the Neon `development` branch, and run `prisma migrate deploy` on production before merging.

## Out of Scope (later phases)

- `razorpay` and `server-only` packages, the Razorpay client and `SUBSCRIPTION_TOTAL_COUNT` (Phase 2)
- `WebhookEvent` model (Phase 3)
- `cancelAtPeriodEnd` and `getBillingSummary` (Phase 4)
- `FREE_LIMITS`, `PRO_GATING_ENABLED` and `hasProAccess` (Phase 5)

## References

- @context/features/billing-spec-files/billing-master-spec.md
- @context/project-overview.md
- @context/coding-standards.md
