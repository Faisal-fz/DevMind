# Billing Phase 5 - Pro Gating

## Overview

Phase 5 of 5 for Razorpay subscriptions. This phase enforces the free tier: 50 items, 3 collections, and no file or image uploads. Pro users have no limits. Everything sits behind `PRO_GATING_ENABLED`, so development stays unrestricted until the flag is turned on in production. Branch: `feature/pro-gating`.

## Requirements

- `PRO_GATING_ENABLED` env var: on only when it's `"true"`. Read by `isGatingEnabled()` in `src/lib/billing/access.ts`.
- `FREE_LIMITS = { items: 50, collections: 3 }` in `src/lib/constants/billing.ts`
- `hasProAccess(user)` in `src/lib/billing/access.ts`:
  - Returns `isPro && (currentPeriodEnd === null || currentPeriodEnd > now)`.
  - Every access check uses it, never `isPro` on its own. The cached flag isn't cleared when a period ends without a webhook.
- `src/lib/billing/limits.ts`. Each helper returns `{ allowed, used?, limit? }`:
  - `canCreateItem(userId)`
  - `canCreateCollection(userId)`
  - `canUploadFiles(userId)`
  - When gating is off, or the user has Pro, everything is allowed.
  - Counts are owner-scoped and use `session.user.id` only, never `DEMO_USER_EMAIL`.
- Enforce the limits on the server:
  - `createItem` action: the item limit, plus Pro-only file and image types.
  - `createCollection` action: the collection limit.
  - `POST /api/upload`: Pro only. Return 403 with `{ success: false, error }` from `errorResponse`.
  - The actions return `{ success: false, error: "<friendly message>", upgradeRequired: true }`, following the `rateLimited` pattern.
- UI:
  - An `useUpgradeToast` hook (like `useRateLimitToast`) shows a toast with an "Upgrade" action linking to `/settings` when `upgradeRequired` comes back from `NewItemDialog`, `CollectionDialog` (create) or a 403 from the upload.
  - A usage meter on `/profile` ("32 / 50 items", "2 / 3 collections") for free users while gating is on. Pro users see "Unlimited".
  - In `ItemTypeSelector`, File and Image are disabled with a lock and a "Pro" label for free users while gating is on. Pro status comes from a server-loaded prop or context, not from the client.
  - The sidebar PRO badges stay as they are.
- After a downgrade:
  - Existing items, collections and files stay readable, editable and deletable.
  - Only creating items or collections over the limit is blocked, along with new uploads.
- Document `PRO_GATING_ENABLED` in `.env.example` (default off).

## Files to Create

1. `src/lib/billing/access.ts` - `isGatingEnabled`, `hasProAccess`
2. `src/lib/billing/limits.ts` - `canCreateItem`, `canCreateCollection`, `canUploadFiles`
3. `src/hooks/use-upgrade-toast.ts` - upgrade toast
4. `src/components/profile/UsageMeter.tsx` - usage meter

## Files to Modify

1. `src/lib/constants/billing.ts` - `FREE_LIMITS`
2. `src/actions/items.ts` - `createItem` limit and Pro-only types
3. `src/actions/collections.ts` - `createCollection` limit
4. `src/app/api/upload/route.ts` - Pro-only uploads
5. `src/types/items.ts`, `src/types/collections.ts` - `upgradeRequired`
6. `src/components/items/NewItemDialog.tsx`, `src/components/items/ItemTypeSelector.tsx` - upgrade toast and locked types
7. `src/components/collections/CollectionDialog.tsx` - upgrade toast
8. `src/app/profile/page.tsx` - usage meter
9. `.env.example` - `PRO_GATING_ENABLED`

## Testing

Mock Prisma, `@/auth` and env with `vi.stubEnv`:

- `isGatingEnabled`: unset, `"true"`, `"false"` and other values
- `hasProAccess`: Pro with a future end, a past end and a null end; not Pro
- the limit helpers:
  - under, at and over the limit
  - Pro bypass
  - gating off
  - the counts are scoped to the user
- `createItem`: blocked at 50 items, file/image blocked for free users, allowed for Pro, allowed when gating is off; existing tests still pass
- `createCollection`: blocked at 3 collections, allowed for Pro and when gating is off
- upload route rules through the shared helper (the route itself isn't unit tested)

Browser check with `PRO_GATING_ENABLED=true` locally:

- a free user at the limits gets the upgrade toast
- File and Image are locked
- the usage meter shows the right counts
- a Pro test subscription removes the limits
- with gating off nothing changes

## Key Gotchas

- Item and collection counts can race (two creates at once can go one over the limit). That's acceptable for a soft limit and needs no transaction.
- Some dashboard queries still use `DEMO_USER_EMAIL`. Gating must not reuse them.
- Check limits on the server in every path. The locked UI is only a hint.
- Turn on `PRO_GATING_ENABLED=true` in Production only after Phases 2 to 4 are live, so users can actually upgrade.

## Out of Scope

- AI features and export (gated when they're built)
- Custom item types
- Locking existing data after a downgrade

## References

- @context/features/billing-master-spec.md
- @context/features/billing-phase-4-spec.md
- @context/project-overview.md
- @src/hooks/use-rate-limit-toast.ts
- @src/actions/items.ts
