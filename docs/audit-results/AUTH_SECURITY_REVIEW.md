# Auth Security Review

**Last audit:** 2026-11-28
**Scope:** `src/auth.ts`, `src/auth.config.ts`, `src/proxy.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/app/api/auth/register/route.ts`, `src/app/api/auth/verify-email/route.ts`, `src/actions/auth.ts`, `src/actions/password-reset.ts`, `src/actions/profile.ts`, `src/lib/email/*` (verification-token, password-reset-token, token-identifiers, verification-email, password-reset-email, verification-config, resend, escape-html), `src/lib/validations/auth.ts`, `src/lib/constants/auth.ts`, `src/lib/db/profile.ts`, `src/app/(auth)/sign-in/page.tsx`, `src/app/(auth)/reset-password/page.tsx`, `src/app/profile/page.tsx`, `src/components/profile/DeleteAccountDialog.tsx`, `prisma/schema.prisma`, `.gitignore`

## Summary

The core cryptography and token handling are sound: CSPRNG tokens, SHA-256 hash-only storage, atomic single-use reset claim, separated reset and verification identifiers, session-scoped profile actions, and bcrypt cost 12. The main gap is that there is no rate limiting of any kind, so credentials sign-in allows unlimited online password guessing. Findings: 0 Critical, 1 High, 2 Medium, 1 Low.

## Findings

### High

#### No rate limiting on credentials sign-in (or any other auth endpoint)

- **File:** `src/auth.ts:18-27`, `src/actions/auth.ts:36-79`, `src/proxy.ts:14-16`
- **Issue:** The credentials `authorize` runs `bcrypt.compare` on every request with no per-IP or per-account counter, lockout or delay:
  ```ts
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.password) return null;
  const isValid = await bcrypt.compare(password, user.password);
  ```
  A repo-wide search for `rate limit`, `throttle` and `upstash` found nothing, and the proxy matcher only covers `/dashboard` and `/profile`. The only throttles in the code are the 60s per-email cooldowns for sending emails (`src/lib/email/verification-token.ts:32-43`, `src/lib/email/password-reset-token.ts:43-54`). These do not limit sign-in attempts. The same gap applies to `changePassword`, which checks `currentPassword` (`src/actions/profile.ts:63`).
- **Attack scenario:** An unauthenticated attacker scripts POSTs to `/api/auth/callback/credentials` (or the sign-in server action) against a known email and runs a password list at the full speed the server allows. Registration only requires 8 characters, so weak passwords are likely. A successful guess gives account takeover.
- **Fix:** Add a shared limiter (for example Upstash Ratelimit, since this is serverless) keyed by IP plus normalized email, and call it before `bcrypt.compare` in `authorize`. Return `null` when the limit is exceeded. Apply the same limiter to `changePassword`.
  ```ts
  const { success } = await signInLimiter.limit(`${ip}:${email}`);
  if (!success) return null;
  ```
- **Reference:** https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#protect-against-automated-attacks

### Medium

#### User enumeration through the register response

- **File:** `src/app/api/auth/register/route.ts:41-44`
- **Issue:** An existing email returns a different response from a new one:
  ```ts
  if (existing) {
    return errorResponse("A user with this email already exists", 409);
  }
  ```
  A new email returns 201 with `{ success: true, ... }`.
- **Attack scenario:** An attacker posts a list of emails to `/api/auth/register` and reads the status code (409 vs 201) to learn which addresses have DevMind accounts. Each probe for an unregistered address also creates an account and sends a verification email, and there is no rate limit. This also makes the sign-in and forgot-password anti-enumeration work pointless.
- **Fix:** Return the same response for both cases. For an existing email, send a "you already have an account" email instead of an error. If the team accepts the UX cost of the explicit 409, record it as an accepted trade-off and rate limit this route.

#### Timing differences reveal which emails have a password account

- **File:** `src/auth.ts:23-26`, `src/actions/password-reset.ts:53-55`, `src/actions/auth.ts:100-103`
- **Issue:** Sign-in skips bcrypt when the user is missing or has no password (`if (!user?.password) return null;`), so the response comes back in milliseconds. A cost-12 `bcrypt.compare` takes about 200 ms or more when the account exists. Forgot-password and resend-verification only await a DB transaction and a Resend API call when the account qualifies (`if (user?.password && !(await isInPasswordResetCooldown(...))) { await sendPasswordResetEmail(...) }`). The generic response text is identical, but the latency is not.
- **Attack scenario:** An attacker sends sign-in requests with a known-wrong password and compares latency per email. Fast means no password account (absent or GitHub-only), slow means a password account exists. The attacker builds a list of valid targets for guessing or phishing.
- **Fix:** In `authorize`, always run bcrypt against a fixed dummy hash when the user or password is missing:
  ```ts
  const hash = user?.password ?? DUMMY_BCRYPT_HASH; // precomputed at cost 12
  const isValid = await bcrypt.compare(password, hash);
  if (!user?.password || !isValid) return null;
  ```
  For the email flows, send the email after responding (for example with `after()` from `next/server`) so latency does not depend on whether the account exists.

### Low

#### Password max length counts characters, bcrypt limit is 72 bytes

- **File:** `src/lib/validations/auth.ts:12-16`
- **Issue:** `.max(72, ...)` counts characters, but bcrypt uses only the first 72 bytes (the schema's own comment says so). A password of multi-byte characters can pass validation and be silently truncated at hash time. Sign-in compares through the same truncation, so the user can still log in. No crash occurs.
- **Attack scenario:** No direct exploit. A user with a long non-ASCII password gets less effective length than they believe, because only the first 72 bytes count. This is only worth fixing because the fix is cheap.
- **Fix:**
  ```ts
  .refine((v) => Buffer.byteLength(v, "utf8") <= 72, "Password must be at most 72 bytes")
  ```

## Accepted Risks

- Existing JWT sessions are not revoked after a password reset (documented in the Forgot Password history entry). A stolen session survives a reset until the JWT expires.
- Other sessions are not revoked on password change or account deletion (documented in the Profile Page history entry). A stolen session stays valid after the user changes the password or deletes the account.

## Needs Manual Review

- With verification enabled, an attacker can register a victim's email with the attacker's password, leaving the account unverified. If the victim then clicks the verification email, the attacker owns a verified account with a password they know. This needs the victim to ignore the "if you didn't create an account" notice, so I did not rate it as a finding. Consider whether to mitigate it, for example by asking the user to set a password during verification.

## Passed Checks

- ✅ Verification and reset tokens come from `crypto.randomBytes(32)` (256 bits) and only a SHA-256 hash is stored (`src/lib/email/verification-token.ts:11-17`, `src/lib/email/password-reset-token.ts:14-27`).
- ✅ Expiry is checked on the server, with expired tokens deleted (24h verification, 1h reset) (`verification-token.ts:51-54`, `password-reset-token.ts:70-73`).
- ✅ Reset is single-use and race-safe: the token is claimed with `deleteMany` and `claimed.count` is checked before the password update (`password-reset-token.ts:75-77`).
- ✅ Verification is single-use: `updateMany` with `emailVerified: null` and `deleteMany` run in one transaction (`verification-token.ts:56-64`).
- ✅ Reset and verification tokens are kept apart: reset lookups require the `password-reset:` prefix (`password-reset-token.ts:22`). A reset token passed to the verify route matches no user, because a `:` isn't allowed by `z.email`.
- ✅ New tokens replace old ones for the same identifier in a transaction (`verification-token.ts:18-27`, `password-reset-token.ts:29-38`).
- ✅ Reset requests don't email GitHub-only accounts and return one generic message (`src/actions/password-reset.ts:31-56`).
- ✅ Links are built from `APP_URL` server config, not the Host header (`src/lib/email/resend.ts:18`). The user's name is HTML-escaped in emails, and the token is URL-encoded.
- ✅ Credentials sign-in is blocked for unverified users inside `authorize`, so direct POSTs to the NextAuth route are covered too (`src/auth.ts:30`). The verification toggle is a server env var only (`src/lib/email/verification-config.ts`).
- ✅ bcrypt cost 12 is used on register, reset and change password (`BCRYPT_SALT_ROUNDS`). No password or hash is returned to the client: `getUserProfile` strips `password` and exposes only `hasPassword` (`src/lib/db/profile.ts:28-29`), and the register route selects only `id`, `name` and `email`.
- ✅ The new-password schema is shared by register, reset and change, and all server entry points run Zod on the server.
- ✅ `changePassword` and `deleteAccount` call `auth()` and use `session.user.id`. They update by `where: { id: userId }`, require the current password (and refuse GitHub-only accounts), check the `DELETE` confirmation on the server, delete tokens and the user in one transaction, and sign out (`src/actions/profile.ts`).
- ✅ The profile page scopes queries to the session user and redirects when the user no longer exists (`src/app/profile/page.tsx:18-24`).
- ✅ Redirect safety: `safeRedirect` rejects `//` and backslashes (`src/actions/auth.ts:27-34`). Auth.js also prefixes relative redirects with the base URL.
- ✅ Sign-in checks the verified status only after the password matches, so it doesn't leak account existence. The sign-in error message is the same for a wrong password and an unknown email.
- ✅ No raw SQL, `dangerouslySetInnerHTML` or `Math.random` in `src/`. `.env*` is gitignored with `.env.example` kept (`.gitignore:34-36`).
- ✅ GitHub account linking by email is not enabled (no `allowDangerousEmailAccountLinking`), so a pre-registered credentials account can't be merged into a GitHub login.
