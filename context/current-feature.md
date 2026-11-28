# Current Feature: Rate Limiting for Auth

## Status

<!-- Not Started|In Progress|Completed -->

In Progress

## Goals

<!-- Goals & requirements -->

- Rate limit auth flows to stop brute force, credential stuffing and abuse of email-sending endpoints
- Use Upstash Redis with `@upstash/ratelimit` (sliding window), configured via `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`
- Reusable utility in `src/lib/rate-limit.ts` that returns `{ success, remaining, reset }`
- Limits:
  - Credentials sign-in: 5 attempts / 15 min, keyed by IP + email
  - Register: 3 attempts / 1 hour, keyed by IP
  - Forgot password: 3 attempts / 1 hour, keyed by IP
  - Reset password: 5 attempts / 15 min, keyed by IP
  - Resend verification: 3 attempts / 15 min, keyed by IP + email
- Get the IP from `x-forwarded-for` (Vercel), falling back to the request
- API routes return 429 with `{ error: "Too many attempts. Please try again in X minutes." }` and a `Retry-After` header
- Frontend shows the rate limit error to the user via toast
- Fail open (allow the request) if Upstash is unavailable or not configured

## Notes

<!-- Any extra notes -->

- Spec: `context/features/rate-limiting-spec.md`
- The spec lists everything as `/api/auth/*` routes, but in this codebase only register is an API route (`POST /api/auth/register`). Sign-in, forgot password, reset password and resend verification are server actions (`src/actions/auth.ts`, `src/actions/password-reset.ts`), so those return the rate limit error through the `{ success, data, error }` pattern instead of a 429; IP comes from `headers()` there
- Limiting sign-in inside the server action (before `signIn`) avoids a custom NextAuth handler; the action is the only entry point the UI uses, but `/api/auth/callback/credentials` can still be posted to directly, so the limit may also belong in `authorize` in `src/auth.ts`
- Closes the High "no rate limiting" finding in `docs/audit-results/AUTH_SECURITY_REVIEW.md`
- Document the two env vars in `.env.example`
- Upstash free tier (10k requests/day) is enough for auth limiting
- Rate limiting middleware can come later

## History

<!-- Keep this updated. Earliest to latest -->

- Initial Next.js setup — Next.js 16, React 19, TypeScript, Tailwind CSS v4, ESLint
- Project setup and boilerplate cleanup
- Dashboard UI Phase 1 — shadcn/ui setup (Button, Input, Kbd), /dashboard route and layout, dark mode by default, item type theme colors, top bar with search and New Item button (display only), sidebar/main placeholders
- Dashboard UI Phase 2 — collapsible sidebar with top bar toggle (always a drawer below 1024px via shadcn Sheet), item types linking to /items/TYPE with icons and counts, favorite and recent collections, user avatar area (shadcn Avatar), item type icon/color constants
- Dashboard UI Phase 3 — main area with 4 stats cards, recent collection cards, pinned items and 10 recent items from mock data; sidebar collapses to an icon rail (logo, type icons, avatar); New Collection button and centered search in top bar; dark themed scrollbars
- Database Setup — Prisma 7 with Neon PostgreSQL via `@prisma/adapter-neon`, initial schema (NextAuth models, indexes, cascade deletes), `init` migration applied to the dev branch, shared Prisma client in `src/lib/prisma.ts`, re-runnable seed for the 7 system item types
- Seed Data — demo user (bcryptjs-hashed password), 7 system item types, 5 collections with 18 items (snippets, prompts, commands, real links); data in `prisma/seed-data.ts`, safe to re-run
- Dashboard Collections — recent collection cards and collection stats loaded from Neon via Prisma (`src/lib/db/collections.ts`), card border from the most-used item type, type icons per collection, Suspense skeletons (scoped to the demo user until auth)
- Dashboard Items — pinned and recent items plus item stats loaded from Neon via Prisma (`src/lib/db/items.ts`), card icon/border from the item type, Pinned section hidden when empty, shared `DEMO_USER_EMAIL` in `src/lib/db/demo-user.ts`, removed `src/lib/dashboard-data.ts`
- Stats & Sidebar — sidebar item types (system types with icons and item counts, linking to /items/TYPE) and collections loaded from Neon via Prisma (`getSystemItemTypes` in `src/lib/db/items.ts`, `getSidebarCollections` in `src/lib/db/collections.ts`), favorites keep the star, recent collections show a colored dot for their most-used item type, "View all collections" link to /collections, Suspense skeletons; seed now sets `isFavorite` (AI Workflows and DevOps)
- Add Pro Badge to Sidebar — subtle outline "PRO" badge (shadcn/ui Badge) on the File and Image types in the sidebar, hidden on the collapsed icon rail; `isProItemType` helper in `src/lib/constants/item-types.ts`
- Auth Phase 1 — NextAuth v5 (`next-auth@beta`) with GitHub OAuth; split config (`src/auth.config.ts` edge-safe providers, `src/auth.ts` with Prisma adapter and JWT sessions, `user.id` on the session); API route at `src/app/api/auth/[...nextauth]`; `src/proxy.ts` redirects signed-out users from `/dashboard/*` to NextAuth's default sign-in page; Session type extended in `src/types/next-auth.d.ts`
- Auth Phase 2 — email/password sign-in via the NextAuth Credentials provider (edge-safe `authorize: () => null` placeholder in `src/auth.config.ts`, replaced in `src/auth.ts` with a bcrypt check against `User.password`); `POST /api/auth/register` (name, email, password, confirmPassword; 201/400/409/500 with `{ success, data, error }`, cost-12 bcrypt hash); Zod added for validation with shared schemas in `src/lib/validations/auth.ts` (emails trimmed and lowercased, passwords 8–72 chars); `.playwright-mcp/` gitignored
- Auth Phase 3 — custom `/sign-in` and `/register` pages in the `(auth)` route group (`pages.signIn` in `src/auth.config.ts`); credentials sign-in, GitHub sign-in and sign-out as server actions in `src/actions/auth.ts` (`callbackUrl` limited to relative paths); register form validates with the shared `registerSchema` before posting to `/api/auth/register`, then redirects to `/sign-in?registered=1`; proxy redirects signed-out users to `/sign-in`; sidebar shows the session user via reusable `UserAvatar` (`src/components/shared/UserAvatar.tsx`, image or initials) with a dropup menu (Profile, Sign out) and a settings link to `/profile`; `SidebarUser` uses Suspense + `connection()` for Cache Components; form fields use `useId` since Next keeps previous routes mounted; shadcn dropdown-menu and label added; removed `src/lib/mock-data.ts`
- Email Verification — `resend` SDK; registration sends a verification email (`src/lib/email/verification-email.ts`, lazy client via `getResend()` in `src/lib/email/resend.ts`, `EMAIL_FROM`/`APP_URL` env with dev defaults `onboarding@resend.dev`/`http://localhost:3000`); single-use 24h tokens in `VerificationToken` storing only a SHA-256 hash (`src/lib/email/verification-token.ts`, no migration); `GET /api/auth/verify-email` sets `emailVerified` and redirects to `/sign-in?verified=1` or `?verifyError=invalid|expired`; credentials sign-in blocked for unverified users via `EmailNotVerifiedError` (custom `CredentialsSignin` code, checked after the password matches); register form shows `CheckInboxNotice` instead of redirecting; `resendVerificationEmail` action + `ResendVerificationButton` with 60s cooldown (`RESEND_COOLDOWN_SECONDS` in `src/lib/constants/auth.ts`) and a response that doesn't reveal whether the account exists; shared `emailSchema` exported from `src/lib/validations/auth.ts`
- Email Verification Toggle — `EMAIL_VERIFICATION_ENABLED` env flag (on unless `"false"`), read via `isEmailVerificationEnabled()` in `src/lib/email/verification-config.ts`; when off, registration skips the Resend email and saves `emailVerified` as now (so re-enabling won't lock users out), credentials sign-in skips the `EmailNotVerifiedError` check, `resendVerificationEmail` returns its generic message without sending; register response adds `verificationRequired`, and the form resets itself then redirects to `/sign-in?registered=1` ("Account created" alert) instead of showing `CheckInboxNotice`; flag documented in `.env.example`
- Forgot Password — "Forgot password?" link next to the sign-in password label (new `labelAction` prop on `FormField`); `/forgot-password` page (`ForgotPasswordForm`) calls `requestPasswordReset` in `src/actions/password-reset.ts`, which always returns the same message and only emails users with a password (GitHub-only accounts get none); reset email via Resend (`src/lib/email/password-reset-email.ts`); single-use 1h tokens with a 60s request cooldown in `VerificationToken` under a `password-reset:<email>` identifier, SHA-256 hash only, no migration (`src/lib/email/password-reset-token.ts`, token claimed with `deleteMany` before the password update so concurrent requests can't reuse it); `/reset-password?token=` page checks the token before showing `ResetPasswordForm`, `resetPassword` action bcrypt-hashes (cost 12) and redirects to `/sign-in?reset=1` ("Password updated" alert), `tokenInvalid` flag shows a "Request a new reset link" link only for bad/expired/used tokens; shared `newPasswordSchema` + `resetPasswordSchema` in `src/lib/validations/auth.ts`; `escapeHtml` moved to `src/lib/email/escape-html.ts`; existing sessions are not revoked on reset
- Profile Page — `/profile` (added to the proxy matcher) sharing the dashboard shell via new `AppShell` (`src/components/layout/AppShell.tsx`); user info card (`UserAvatar` with new `fallbackClassName`, name, email, Email/GitHub badge, join date) and usage stats (total items, collections, per-type counts) loaded for the session user via `getUserProfile`/`getProfileStats` in `src/lib/db/profile.ts`; page redirects to `/sign-in` if the session's user no longer exists; `changePassword` and `deleteAccount` server actions in `src/actions/profile.ts`; change password (email accounts only, hidden for GitHub-only) in a shadcn Dialog with current-password check via `changePasswordSchema`, closes and shows a toast on success; delete account in a shadcn AlertDialog requiring the user to type `DELETE` (`DELETE_ACCOUNT_CONFIRMATION` in `src/lib/constants/auth.ts`, checked client and server side), deletes verification/reset tokens and the user in one transaction (cascades handle the rest), then signs out to `/sign-in?deleted=1`; Sonner toaster added to the root layout (dark only, `next-themes` removed); password reset identifier helper moved to `src/lib/email/token-identifiers.ts`; other sessions are not revoked on password change or delete (JWT)
- Fix User Enumeration — fixes the two Medium findings from the auth audit (`docs/audit-results/AUTH_SECURITY_REVIEW.md`); credentials sign-in always runs bcrypt via `verifyPassword` in `src/lib/password.ts` (dummy cost-12 hash when the user is missing or GitHub-only); forgot-password and resend-verification send their emails with `after()` from `next/server` so latency is the same for every email; with verification on, `POST /api/auth/register` hashes before the lookup and returns the same `201 { email, verificationRequired }` for existing emails, emailing the owner instead (new verification link for unverified password accounts, otherwise an "account already exists" email from `src/lib/email/account-exists-email.ts` with a 60s cooldown under an `account-exists:<email>` `VerificationToken` identifier, no migration); response no longer includes `id`, `name` or `emailSent`, and `CheckInboxNotice` always shows "Check your inbox"; with verification off, register still returns 409 (accepted trade-off, no private channel to the owner); rate limiting (High) and the 72-byte password limit (Low) are still open
