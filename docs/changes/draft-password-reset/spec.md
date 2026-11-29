---
change: draft-password-reset
stage: spec
status: superseded
date: 2026-11-29
---

# Spec: self-service password reset

## User journey

1. On `/login` the user selects **Forgot password?** and lands on `/forgot-password`.
2. They enter their email and submit. Whether or not an account exists, they see the same message:
   "If an account exists for that email, a reset link is on its way."
3. If an account exists, they receive an email titled "Reset your Eventorch password" with a button
   linking to `/reset-password?token=<token>`. The link is valid for 30 minutes and works once.
4. On `/reset-password` they enter a new password twice (minimum 8 characters, matching the
   registration rule) and submit.
5. On success they see a confirmation with a **Sign in** action. Every existing session for that
   account is signed out.
6. If the link is missing, expired, already used or replaced by a newer one, they see an error that
   explains this and links back to `/forgot-password` to request a new one.

## API (identity module, under the existing public `/api/v1/authentication/**` matcher)

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/api/v1/authentication/password-reset/request` | `{ email }` | `200` with the generic success body every time, whether or not the account exists. `400` only for a malformed email. |
| POST | `/api/v1/authentication/password-reset/confirm` | `{ token, newPassword }` | `200` on success. `400` "This reset link is invalid or has expired." for a token that is unknown, expired or already used. `400` validation error for a password under 8 characters. |

Neither endpoint returns `401`, so the frontend's 401 refresh-and-redirect interceptor never fires on
these pages.

## Data

New table `eventorch.password_reset_tokens` (migration `V150`):
`id`, `user_id` (FK to `users`, `ON DELETE CASCADE`), `token_hash` (unique), `expires_at`, `used_at`
(nullable), `created_at`, `updated_at`. Indexed on `user_id`.

## Security and privacy rules

- **Token:** 32 bytes from `SecureRandom`, base64url-encoded. Only its SHA-256 hash is stored, the same
  approach as refresh tokens. The raw token exists only in the email.
- **Single use:** confirming sets `used_at`. Issuing a new token marks the user's earlier unused
  tokens as used, so only the latest link works.
- **Expiry:** 30 minutes, set by `eventorch.password-reset.ttl` (default `PT30M`).
- **No account enumeration:** the request endpoint returns the same response for known and unknown
  emails. The email is sent on a background thread after the transaction commits, so response time
  doesn't reveal whether an email went out.
- **Throttle:** if the user was issued a token less than 60 seconds ago, no new token or email is
  created. The response is unchanged.
- **Session revocation:** a successful reset revokes all of the user's refresh tokens. An access token
  already issued stays valid until it expires (default 1 hour). That's an accepted limit of
  stateless JWTs.
- **Password storage:** uses the existing `PasswordEncoder`.
- **Referrer leakage:** the reset page sets `referrer: no-referrer`, so the token in its URL is not sent
  to other sites.
- **Logging:** never log the raw token, the reset link or the email address, except that under the `local` Spring profile with email delivery unconfigured the link is logged at WARN for local testing. Any other profile with email delivery unconfigured logs only an error with the user id.
- **Personal data (NDPA):** stores only a user id and a token hash. Rows are deleted with the user
  (cascade). No new personal data is collected.

## Frontend

- Routes `app/(auth)/forgot-password` and `app/(auth)/reset-password`, both inside `AuthShell` like
  login and register.
- Use the shared `FormField`, `MainButton`, `InlineNotice` (error states) and `EmptyState` (terminal
  success states) components, with registry icons only: `Sms`, `Shield`, `TickCircle`, `Danger` and
  `ArrowLeft2`.
- Validate with zod in `src/modules/auth/schemas.ts`. Calls go through `AuthService` and the existing
  service-hook pattern. Error copy lives in `auth-errors.ts`.

## Out of scope

- Rate limiting by IP. No rate-limit infrastructure exists yet; the per-account throttle above covers
  the email-flood case.
- Changing your password from Settings while signed in.
- Cleanup job for expired token rows (they're small, and cascade-delete with the user).

## Concerns for a person to decide

- `docs/rules/backend.md` says application services should depend on ports, not repositories. The
  identity module's existing services inject repositories directly, so this change follows the
  module's current pattern rather than adding a one-off port.
- The existing login view assembles `Alert` + `AlertTitle` + `AlertDescription` inline, which breaks
  frontend rule 5 (props-based single components). This is flagged and left unchanged because it's
  outside this change.
