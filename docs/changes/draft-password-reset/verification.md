---
change: draft-password-reset
stage: verification
status: superseded
date: 2026-11-29
---

# Verification: self-service password reset

All checks below ran locally on 2026-11-29 against the worktree stack (Postgres in Docker, `bootRun`,
`pnpm dev`), using throwaway `@example.test` accounts.

## Static checks

- `./gradlew compileJava`: passes.
- `tsc --noEmit` (eventorch-app): no errors in the changed files. 20 errors that predate this change
  remain in `src/modules/events/**` (untouched).
- `eslint src/modules/auth "app/(auth)" --max-warnings=0`: passes.
- Migration `V150__password_reset_tokens` applied cleanly on boot.

## API

| Check | Result |
|---|---|
| Request for a known email / unknown email | Both `200` with the same body |
| Request with a malformed email | `400` validation |
| Second request within 60 seconds | `200`, no new link (throttled) |
| 10 parallel requests for one account | 1 link minted, 1 live row |
| Confirm with a bad token | `400` "This reset link is invalid or has expired." |
| Confirm with a password under 8 characters / over 72 UTF-8 bytes | `400` validation |
| Confirm with a valid token | `200` |
| Reuse of a redeemed token | `400` |
| 8 parallel confirms with one token | exactly one `200`, seven `400` |
| Login with the old password / new password after reset | `401` / `200` |
| Refresh with a session issued before the reset | `401` (revoked) |
| Email delivery configured (Resend) | email sent after commit on a background thread; link not logged |

## Browser journey (in-app browser, desktop and 375px mobile)

- Login → **Forgot password?** opens `/forgot-password` (previously a 404).
- An empty submit shows inline validation. A valid submit shows "Check your email".
- `/reset-password` with no token shows the "incomplete link" notice with recovery link.
- A bad token shows the "couldn't update your password" notice with recovery link.
- A password mismatch shows an inline error.
- A valid link: the token is removed from the address bar and the password is updated. **Sign in**
  with the new password works.
- The reset page sends `<meta name="referrer" content="no-referrer">`.
- No failed network requests on the new pages. The only console errors seen were the existing
  `/api/auth/token` 401 session probe and dev HMR websocket noise.

## Security review

The `healthalyst-sdlc:security-reviewer` agent found no critical or high issues. Every finding it
confirmed was fixed and re-tested:

1. **Single-use was not atomic (medium):** fixed with a conditional `redeem` UPDATE.
2. **Concurrent requests bypassed the throttle (low):** fixed by row-locking the user with
   `findByEmailForUpdate`.
3. **Over-72-byte passwords got a misleading error (low):** fixed with a byte-length check on the
   server and the client.
4. **Email address in the failure log (low, NDPA):** the log now records the user id instead.
5. **Token left in the URL and history (low):** removed with `history.replaceState`.
6. **Success copy overstated the sign-out:** reworded.

## Residual risk

- Access tokens issued before a reset stay valid until they expire (default 1 hour). The success
  message says so.
- When the email has an account, the request step takes about 11ms longer (token write). Registration
  already reveals whether an email exists (`409`), so this adds no new exposure.
- No IP rate limiting exists in the app. Only the per-account throttle applies.
- Used and expired token rows are never cleaned up (out of scope; worth a scheduled delete).
- No automated tests were added, per `AGENTS.md` (tests only when the developer asks).
- Not checked: real email rendering in a mail client.
