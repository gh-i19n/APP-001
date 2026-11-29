---
change: draft-password-reset
stage: plan
status: superseded
date: 2026-11-29
---

# Plan: self-service password reset

## Backend (`server/`)

1. `db/migration/V150__password_reset_tokens.sql`: create the table and indexes.
2. `identity/domain/model/PasswordResetToken.java`: JPA entity extending `BaseEntity`.
3. `identity/infrastructure/PasswordResetTokenRepository.java`: find by hash, find the latest for a
   user, mark a user's unused tokens as used.
4. `identity/infrastructure/RefreshTokenRepository.java`: add a bulk "revoke all for user" query.
5. `identity/application/exception/InvalidPasswordResetTokenException.java`, mapped to `400` in
   `shared/error/GlobalExceptionHandler.java`.
6. `identity/application/PasswordResetService.java`: `requestReset(email)` and
   `confirmReset(token, newPassword)`, owning the transaction and the rules in the spec.
7. `identity/application/PasswordResetRequestedEvent.java` and `PasswordResetEmailListener.java`: an
   after-commit listener that sends the email on a virtual thread, using `EmailDeliveryPort` and
   `EventorchEmailTemplateRenderer`.
8. `identity/interfaces/PasswordResetController.java` and DTOs `PasswordResetRequest` and
   `PasswordResetConfirmRequest`. Each handler is a single service call.

## Frontend (`client/apps/eventorch-app/`)

1. `src/modules/auth/schemas.ts`: `forgotPasswordSchema` and `resetPasswordSchema` (with a
   passwords-match check).
2. `src/modules/auth/form-schemas.ts`: `ForgotPasswordFormSchema` and `ResetPasswordFormSchema`.
3. `src/modules/auth/types`: payload types.
4. `src/modules/auth/services/auth.service.ts`: `requestPasswordReset` and `confirmPasswordReset`.
5. `src/modules/auth/services/use-auth-service.ts`: the two mutation hooks.
6. `src/modules/auth/services/auth-errors.ts`: `forgotPassword` and `resetPassword` contexts.
7. `src/modules/auth/_views/forgot-password/index.tsx` and `_views/reset-password/index.tsx`.
8. `app/(auth)/forgot-password/page.tsx` and `app/(auth)/reset-password/page.tsx`, with the reset page
   setting `referrer: no-referrer`.

## Verification

- Backend: `./gradlew compileJava`, then restart `bootRun` and confirm `V150` applies.
- Frontend: `pnpm --filter eventorch typecheck` and `lint`.
- Real journey in the browser:
  - register a user, then request a reset
  - read the link from the backend log (no-op email gateway)
  - set a new password, then sign in with it
  - check that the old password fails, the reused link fails, a bad token fails, and an unknown email
    gets the generic response
  - check the console and network for errors
- Security review with the `healthalyst-sdlc:security-reviewer` agent.
- No new automated tests: `AGENTS.md` says to add tests only when the developer asks.
