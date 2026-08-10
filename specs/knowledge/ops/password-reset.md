# Password reset (M10)

## Account entry (signed in)

`/[locale]/account` shows a **Change password** button (`account.changePassword`) that opens
`/[locale]/account/reset?email=…` with the account email prefilled on
`ResetRequestForm`. No separate instructional hint paragraph on that page.
2. `POST /api/auth/reset-password/request` → always 200
   `message_key:"auth.resetRequested"` (no enumeration). If the email exists,
   create a token and send a Resend email; failures are logged and swallowed.
3. Email link `{APP_URL}/[locale]/account/reset?token=...` → `ResetConfirmForm`.
4. `POST /api/auth/reset-password/confirm` → `consumeResetToken` →
   `resetPassword` (bcrypt). 200 on success; 400 `auth.resetInvalid` /
   `auth.resetExpired` on bad/expired token or weak password.

## Components

| Layer | File |
| --- | --- |
| DB schema | `src/lib/db/schema.ts` `passwordResetTokens` |
| Migration | `drizzle/0004_blushing_anthem.sql` |
| Auth lib | `src/lib/auth/reset.ts` (`createResetToken` / `consumeResetToken` / `resetPassword`) |
| Schemas | `src/lib/auth/schemas.ts` (`resetRequestBodySchema` / `resetConfirmBodySchema`) |
| Email client | `src/lib/email/client.ts` `sendEmail` (Resend, never throws to caller) |
| Email template | `src/lib/email/templates/reset-password.ts` (`buildResetEmail` / `buildResetUrl`) |
| Request API | `src/app/api/auth/reset-password/request/route.ts` |
| Confirm API | `src/app/api/auth/reset-password/confirm/route.ts` |
| UI | `src/components/auth/ResetRequestForm.tsx` · `ResetConfirmForm.tsx` · `src/app/[locale]/account/reset/page.tsx` |

## Env

| Variable | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Resend send auth |
| `RESEND_FROM` | From address |
| `APP_URL` | Reset link base |

## Verify

- `src/lib/auth/reset.test.ts`: token create / consume / expiry / consumed-once / weak password.
- `src/app/api/auth/reset-password/{request,confirm}/*.integration.test.ts`: request always 200 for unknown email; confirm updates password; expired rejected.
- `e2e/m10-reset-password.spec.ts`: request reset, see confirmation, confirm form renders, invalid token rejected.
- Real Resend send is verified by `scripts/verify-apis.ts` smoke, not in CI.

## Notes

- Token = 32 random bytes (base64url); DB stores only `SHA-256(token)`, never
  the raw token. TTL 30 min (`RESET_TOKEN_TTL_MS`). Single-use via `consumedAt`
  (ADR-027).
- Request endpoint returns 200 even if `RESEND_*` env is missing: the token is
  created but no email is sent. Safe degradation, no enumeration.
- Integration tests need the `password_reset_tokens` table: run
  `make db-migrate` against the test DB (loads `.env.local`) before the suite.

## Resend domain (local / prod)

Verified sending domain: **`mypoke.trade`** (Resend status `verified`).

Set in `.env.local` / deploy env:

```bash
RESEND_FROM="mypoke.trade <noreply@mypoke.trade>"
```

With a verified domain, password-reset mail can go to **any** recipient. The old
`@resend.dev` sandbox only delivered to the Resend account owner.

## Resend sandbox gotcha (unverified)

With the default `RESEND_FROM=mypoke.trade <noreply@resend.dev>` (unverified
domain), Resend **only delivers to the Resend account owner's email**. Sending
to any other address returns HTTP 403 `validation_error`, e.g.:

> You can only send testing emails to your own email address
> (resend@….com). To send emails to other recipients, please verify a domain…

The API still returns 200 to the browser (no enumeration). In non-production,
the request route logs the reset URL so the flow stays testable:

```
[reset-password] email not sent; reset URL for local testing: …
```

**Fix options:**

1. Request reset with the Resend account email (the one in the 403 message), or
2. Verify a domain at [resend.com/domains](https://resend.com/domains) and set
   `RESEND_FROM` to an address on that domain.
