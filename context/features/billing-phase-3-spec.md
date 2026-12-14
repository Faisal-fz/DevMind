# Billing Phase 3 - Webhook

## Overview

Phase 3 of 5 for Razorpay subscriptions. A Razorpay webhook keeps each user's subscription in step with Razorpay: renewals, failed charges, cancellations and expiry. It also grants Pro when the user closes the tab before `verifySubscriptionPayment` runs. Each event is handled at most once. Branch: `feature/billing-webhook`.

## Requirements

- Migration `add_webhook_events`: new model `WebhookEvent` (table `webhook_events`) with:
  - `id String @id` (the Razorpay event ID)
  - `event String`
  - `processedAt DateTime @default(now())`
- `verifyWebhookSignature(rawBody, signature)` in `src/lib/billing/webhook.ts`:
  - Wraps `validateWebhookSignature` with `RAZORPAY_WEBHOOK_SECRET`.
  - Returns false (never throws) when the signature or the secret is missing.
- `handleRazorpayEvent(eventId, payload)` in `src/lib/billing/webhook.ts`:
  - Already recorded event IDs return `"duplicate"` without doing anything.
  - Handled events: `subscription.authenticated`, `activated`, `charged`, `pending`, `halted`, `cancelled`, `completed`, `updated`, `paused` and `resumed`. For these:
    1. Take the subscription ID from `payload.subscription.entity.id`.
    2. **Re-fetch the subscription from Razorpay** instead of trusting the payload, since events can arrive out of order.
    3. Call `syncSubscription`.
    4. Record the event ID.
  - An unknown subscription (`syncSubscription` returns null) is still recorded and logged, so Razorpay stops retrying it.
  - Other events are logged and return `"ignored"` without being recorded.
  - If the fetch or sync throws, the event is **not** recorded and the error is rethrown, so Razorpay retries it.
- `POST /api/webhooks/razorpay` (`src/app/api/webhooks/razorpay/route.ts`, `runtime = "nodejs"`):
  1. Read the raw body with `req.text()` before any JSON parsing.
  2. Verify the `x-razorpay-signature` header. Return 400 on failure.
  3. Event ID: the `x-razorpay-event-id` header, falling back to a SHA-256 hash of the raw body.
  4. Parse the JSON (400 if it's invalid) and call `handleRazorpayEvent`.
  5. Return 200 for handled, duplicate and ignored events, and 500 when handling throws.
  6. Errors go through the shared `errorResponse` helper and never include internal details.
- No `proxy.ts` change: `/api/*` isn't in the proxy matcher.
- Document the webhook setup in `.env.example` next to `RAZORPAY_WEBHOOK_SECRET`:
  - the URL to use
  - the events to tick in the Razorpay dashboard
  - ngrok for local testing

## Files to Create

1. `prisma/migrations/<timestamp>_add_webhook_events/migration.sql` - `WebhookEvent` table
2. `src/lib/billing/webhook.ts` - `verifyWebhookSignature`, `handleRazorpayEvent`
3. `src/lib/db/webhook-events.ts` - `isWebhookEventProcessed`, `recordWebhookEvent`
4. `src/app/api/webhooks/razorpay/route.ts` - webhook route

## Files to Modify

1. `prisma/schema.prisma` - `WebhookEvent` model
2. `src/types/billing.ts` - narrowed webhook payload type (no `any`)
3. `.env.example` - webhook setup notes
4. `context/project-overview.md` - `WebhookEvent` in the schema

## Testing

Mock Prisma and `@/lib/razorpay`:

- `verifyWebhookSignature`: valid, invalid, missing signature, missing secret
- `handleRazorpayEvent`:
  - each handled event re-fetches and syncs, then records the event
  - a duplicate event ID
  - an unhandled event (not recorded)
  - an unknown subscription (recorded and logged)
  - the Razorpay fetch throws (not recorded, rethrown)
  - the sync throws (not recorded, rethrown)
- `isWebhookEventProcessed` and `recordWebhookEvent` queries. Recording an ID twice must not throw (treat a unique constraint error as already recorded).

Manual check with ngrok and Razorpay Test mode:

- subscribe and close the tab straight after paying (the webhook alone grants Pro)
- resend an event from the dashboard (counted as a duplicate)
- a bad signature (400)

## Key Gotchas

Use Context7 to check the current `razorpay` Node SDK API before building.

- The signature covers the exact raw body. Don't parse and re-stringify the JSON before verifying it.
- Check in the Razorpay dashboard that deliveries include `x-razorpay-event-id`, and keep the body-hash fallback either way.
- Razorpay retries deliveries that don't get a 2xx response, and can send the same event more than once. That's why event IDs are recorded only after a successful sync.
- Webhook secrets differ between Test and Live mode, and between local (ngrok) and deployed URLs.
- On Vercel Preview deployments, Deployment Protection blocks Razorpay unless the webhook URL has a bypass.

## Out of Scope (later phases)

- Cancel button, `cancelAtPeriodEnd`, halted-payment UI and cancelling on account deletion (Phase 4)
- Pro gating (Phase 5)
- `payment.*` and `invoice.*` events. Subscription events plus re-fetching cover access.

## References

- @context/features/billing-master-spec.md
- @context/features/billing-phase-2-spec.md
- @src/lib/db/billing.ts
- @src/lib/api.ts
