# Current Work: Auth Session 401 Stabilization

**Author**: Codex
**Date**: 2026-06-03T08:02:52+01:00
**Scope**: Fullstack bugfix

## Prompt Intent

User reported repeated `401 Unauthorized` responses after registration/login
following the local database reset, then clarified it may be a config issue.

## Status

Complete.

## Notes

- Prior loop status is idle and the previous feature is complete.
- Screenshot showed `/api/auth/token` and `/api/v1/events` returning 401.
- Diagnosed stale browser session/token state after DB reset, plus auth
  interceptors touching public auth endpoints.
- Frontend no longer attaches bearer auth to `/api/v1/authentication/**`.
- `/api/auth/token` now clears local auth cookies when session metadata is
  missing or invalid.
- Backend now ignores bearer tokens only for intentionally public endpoints, so
  malformed stale tokens do not preempt login/register.
- Added backend auth regression tests for malformed stale bearer headers on
  registration/login.
- Removed a dead React Query Devtools import/comment to restore full frontend
  lint.
- Found and fixed local config indentation: `eventorch` was nested under `jwt`
  in `server/config/application-local.yaml`, so DeepSeek/provider config was not
  loaded under `eventorch.*`.
- Added local `eventorch.plan-agent.ai.provider: deepseek` without printing or
  changing the secret values.
- Made backend CORS configurable and defaulted local allowed origins to both
  `http://localhost:3000` and `http://localhost:3003`.
- Fixed the `/events` token-validation path by forcing JWT issuer and
  resource-server decoder to the same algorithm, `HS256`.
- Added a regression test for the exact `/events` failure surface: register,
  use the real issued access token, and list events.

## Verification

- `pnpm --filter eventorch typecheck`: PASS
- `pnpm --filter eventorch lint`: PASS
- Backend targeted test was not executed because `JAVA_HOME` is not set and no
  `java` binary is available.
- Readiness checklist file was not present in this checkout.
- Safe local YAML key-shape check confirms top-level `jwt` and `eventorch`.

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
