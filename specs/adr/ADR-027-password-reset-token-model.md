# ADR-027: Password reset token model

## Status

Accepted

## Context

M10 implements APP-ACCT-003 (real password reset via email). The MVP already
uses opaque DB-backed sessions (ADR-008) and bcrypt password hashes. The reset
flow must:

- Send a real email (Resend) with a single-use link.
- Not reveal whether an email is registered (no user enumeration).
- Expire links and reject replay.
- Reuse the existing `users.passwordHash` + bcrypt path rather than a second
  credential mechanism.

Alternatives considered:

1. **Stateless signed token (JWT-like, no DB row)** — no DB table, but
   revocation before expiry is impossible and "consumed" cannot be enforced
   without a denylist, which is itself state.
2. **DB row storing the raw token** — simpler lookup, but a DB leak exposes
   live reset tokens directly.
3. **DB row storing a SHA-256 hash of the token, with `expiresAt` +
   `consumedAt`** — lookup by hash, raw token only in the email/URL, replay
   and expiry enforceable, and a DB leak does not reveal usable tokens.

## Decision

Add a `password_reset_tokens` table (`src/lib/db/schema.ts`, migration
`drizzle/0004_blushing_anthem.sql`) with `id`, `userId` (FK → `users.id`,
`ON DELETE CASCADE`), `tokenHash`, `expiresAt`, `consumedAt` (nullable),
`createdAt`.

Token lifecycle (`src/lib/auth/reset.ts`):

- `createResetToken(userId)`: 32 random bytes → base64url raw token; store
  **only** `SHA-256(rawToken)` as `tokenHash`; `expiresAt = now + 30m`
  (`RESET_TOKEN_TTL_MS`). Return the raw token once to the caller (used only
  in the email link).
- `consumeResetToken(rawToken)`: hash the input, look up by `tokenHash` where
  `consumedAt IS NULL AND expiresAt > now`; on match set `consumedAt = now`
  and return `userId`; otherwise return null (invalid / expired / consumed).
- `resetPassword(userId, newPassword)`: bcrypt-hash the new password and
  update `users.passwordHash`.

API contract:

- `POST /api/auth/reset-password/request` always returns 200 with
  `message_key:"auth.resetRequested"` whether or not the email exists; a token
  is created and an email sent only when the user exists. Email send failures
  are logged and swallowed so the 200 contract holds.
- `POST /api/auth/reset-password/confirm` returns 200 on success, or 400 with
  `message_key:"auth.resetInvalid"` / `"auth.resetExpired"` for bad tokens or
  weak passwords.

## Rationale

Option 3 is the only model that gives single-use, expiry, and replay
protection while keeping the raw token out of the database. It reuses the
existing bcrypt path (`password.ts`) and the opaque-credential philosophy of
ADR-008. The 30-minute TTL is short enough to limit exposure and long enough
for email delivery. Storing a hash (not the raw token) means a read-only DB
leak cannot be used to reset accounts.

## Consequences

- **Positive:** enumeration-resistant request endpoint; replay and expiry
  enforced at the DB; raw token never persisted; existing bcrypt path reused.
- **Negative:** one DB table and one migration; tokens are single-use so a
  user who clicks an old link after resetting must request again (acceptable).
- **Operational:** `RESEND_API_KEY`, `RESEND_FROM`, and `APP_URL` must be set
  for the email to send; the request endpoint still returns 200 if they are
  missing, so the flow degrades safely (token is created but no email).
- **Follow-up:** rotate/expire consumed rows via a periodic cleanup if the
  table grows; out of M10 scope.

## Date

2026-08-10
