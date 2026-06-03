# Current Feature Context

**Feature Name**: Auth Session 401 Stabilization
**Status**: Complete

## Current Task

Fix repeated `401 Unauthorized` responses on `/events` after registration/login
or database reset by stabilizing the real browser session and protected-route
flow.

**Started**: 2026-06-03T07:41:23+01:00
**Reopened**: 2026-06-03T07:52:53+01:00
**Updated**: 2026-06-03T08:02:52+01:00

## Acceptance Criteria

- Registration/login establishes a valid authenticated session.
- Frontend protected event APIs receive a valid bearer token.
- Stale or invalid post-reset cookies/tokens are cleared instead of leaving the
  UI in a broken authenticated state.
- Regression coverage is added around the fixed auth/session behavior where
  practical.

## Notes

- User screenshot shows `/api/auth/token` and `/api/v1/events` returning 401.
- Recent local DB reset invalidated any persisted refresh-token rows, so stale
  browser cookies/local session state are a likely trigger, but the application
  should recover cleanly.
- User reports the issue persists and may not be primarily auth. New screenshot
  shows `/events` rendering while `/api/auth/token`, `/api/auth/refresh`, and
  event list calls return 401, indicating protected-route/session gating is also
  failing.
- Follow-up config diagnosis found `server/config/application-local.yaml` had
  `eventorch` nested under `jwt`, so DeepSeek/provider config was not applied as
  `eventorch.*`.
- Backend CORS was hardcoded to `http://localhost:3003`, which fails when the
  frontend is run on another local port such as `3000`.
- `/events` 401 root cause is likely backend JWT validation: JJWT issued tokens
  with implicit HMAC algorithm selection while Spring `NimbusJwtDecoder`
  decoded with its default HMAC algorithm. A local `jwt.secret` length change can
  make issued tokens fail resource-server validation.

## Outcome

- Frontend auth requests no longer ask `tokenManager` for an access token or
  attach stale bearer headers to `/api/v1/authentication/**`.
- `/api/auth/token` now clears access, refresh, and metadata cookies when the
  local session is missing or invalid, preventing stale browser state from
  lingering after a DB reset.
- Backend public endpoints now ignore bearer tokens only where the route is
  intentionally public, so malformed stale tokens cannot break login/register.
- Added backend regression coverage for registration and login with a malformed
  stale bearer token.
- Removed a dead React Query Devtools import/comment that blocked full frontend
  lint.
- Corrected ignored local YAML structure so `jwt` and `eventorch` are top-level
  sections, and set local `eventorch.plan-agent.ai.provider` to `deepseek`.
- Made backend CORS configurable through
  `CORS_ALLOWED_ORIGIN_PATTERNS`, defaulting to both
  `http://localhost:3000` and `http://localhost:3003`.
- Forced JWT issuance and resource-server decoding to `HS256` on both sides.
- Added an event integration regression that registers a user, takes the real
  returned access token, and calls `GET /api/v1/events` with it.

## Verification

- `pnpm --filter eventorch typecheck`: PASS
- `pnpm --filter eventorch lint`: PASS
- Backend targeted test could not run in this shell because `JAVA_HOME` is not
  set and no `java` binary is available.
- Readiness checklist file was not present in this checkout; searched with
  `find . -path '*readiness-checklist.md' -print`.
- Safe local YAML key-shape check confirms top-level `jwt` and `eventorch`
  sections without printing secret values.

## Files Changed / Created

Changed:
- `client/apps/eventorch-app/app/api/auth/token/route.ts`
- `client/apps/eventorch-app/src/lib/http/httpConfig.ts`
- `client/apps/eventorch-app/src/lib/react-query/query-provider.tsx`
- `server/config/application-local.yaml` (ignored local config)
- `server/src/main/java/org/i19n/eventorch/shared/infrastructure/CorsConfigurationProvider.java`
- `server/src/main/java/org/i19n/eventorch/shared/infrastructure/JsonWebTokenService.java`
- `server/src/main/java/org/i19n/eventorch/shared/infrastructure/SecurityConfiguration.java`
- `server/src/main/resources/application.yaml`
- `server/src/test/java/org/i19n/eventorch/modules/event/interfaces/EventControllerIntegrationTest.java`
- `server/src/test/java/org/i19n/eventorch/modules/organization/interfaces/OrganizationRegistrationControllerIntegrationTest.java`
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `.ai/state/loop-status.md`

Created:
- None
