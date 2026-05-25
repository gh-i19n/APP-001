# Current Feature Context

**Feature Name**: Implement logout
**Status**: Done
**Started**: 2026-05-25T11:48:10+01:00
**Reference**: User asked to implement logout.

## Context Switch

- Previous task `Diagnose FAILED_EXTRACTION extraction result` was interrupted by the user.
- This task supersedes that diagnosis for now.

## Scope

- Inspect current backend and frontend authentication flow.
- Implement logout through the existing auth architecture.
- Ensure persisted refresh tokens are revoked/invalidated where the backend supports it.
- Ensure frontend session state and local token state are cleared and the user is redirected to the real login route.

## Acceptance Criteria

- [x] User can trigger logout from the authenticated dashboard UI.
- [x] Logout clears the Next.js session cookie and client-side token state.
- [x] Backend refresh token is revoked when available through the existing BFF logout route.
- [x] Typecheck, lint, tests, production build, and diff whitespace checks pass.

## Implementation Summary

- Added an auth module `LogoutButton` that calls the existing logout flow and shows a pending state.
- Mounted the logout button in the dashboard route-group layout so it is available on authenticated pages.
- Changed logout navigation to `router.replace('/login')` so the browser history does not retain the protected dashboard page after logout.

## Files Changed / Created

- `client/apps/eventorch-app/app/(dashboard)/layout.tsx`
- `client/apps/eventorch-app/src/modules/auth/components/logout-button.tsx`
- `client/apps/eventorch-app/src/modules/auth/hooks/use-logout.ts`
- `client/apps/eventorch-app/src/modules/auth/index.ts`

## Verification

- `pnpm --filter eventorch typecheck` passed.
- `pnpm --filter eventorch lint` passed.
- `pnpm --filter eventorch test` passed; no test files exist yet.
- `pnpm --filter eventorch build` passed.
- `git diff --check` passed.
- `pnpm run dev` was attempted; port `3003` is already occupied by an existing Next dev process, so no second dev server was started.
