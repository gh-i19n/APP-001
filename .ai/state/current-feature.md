# Current Feature Context

**Feature Name**: Missing-field suggestion badge
**Status**: Complete
**Started**: 2026-05-26T08:02:42+01:00
**Workflow**: blackbox-fullstack-frontend-feature

## Bug Report

User clarified the intended product treatment for missing fields:

- Missing fields should not be presented as resolvable planning issues in the rail.
- Missing fields should become rotating suggestions shown as a badge at the bottom-left of the plan page only.
- The badge should be reusable anywhere.

## Repro / Evidence

- The redesign rail currently lists `data.missingFields` under "What needs you" when no persisted planning issues exist.
- This makes missing fields look like actionable issue-resolution records, which is not the intended UX.

## Scope

- Add a reusable rotating suggestion badge component with 7-second cycling and fade transition.
- Show missing-field suggestions at the bottom-left of the plan page only.
- Remove missing-field fallback rendering from the rail so the rail does not imply missing fields are planning issues.

## Non-Negotiables

- Frontend-only change.
- Use token-backed styling and existing UI package patterns.
- Do not add frontend packages.
- Keep existing persisted planning-issue resolver behavior unchanged.

## Acceptance Criteria

- [x] Reusable suggestion badge component exists outside the feature module.
- [x] Badge cycles suggestions every 7 seconds.
- [x] Suggestion text fades between changes.
- [x] Plan page shows missing-field suggestions bottom-left.
- [x] Missing fields are not shown as "Resolve" items in the rail.
- [x] Frontend typecheck/lint pass.
- [x] State files updated with final outcome.

## Outcome

- Added reusable `SuggestionBadge` in `@eventorch/ui/components/suggestion-badge`.
- Wired the plan dashboard to turn `data.missingFields` into bottom-left planning suggestions.
- Removed the missing-field fallback from the orchestration rail so the rail only shows real persisted planning issues.
- Left the existing planning issue resolver intact.

## Verification

- `pnpm --dir client/apps/eventorch-app exec tsc --noEmit --pretty false` passed.
- `pnpm --dir client/apps/eventorch-app exec eslint . --max-warnings=0` passed.
- `pnpm --dir client/packages/ui exec eslint src/components/suggestion-badge.tsx --max-warnings=0` passed.
- `pnpm --dir client/apps/eventorch-app build` passed outside the sandbox after the expected Turbopack sandbox port-binding failure.
- `git diff --check` passed.

## Notes

- Full `client/packages/ui` typecheck/lint still has pre-existing package issues unrelated to this component, including old `@workspace/ui` imports and an unused `triggerClassName` warning.

## Follow-up Adjustment

- **Started**: 2026-05-26T08:17:31+01:00
- User requested changing the suggestion rotation cadence from 3 seconds to 7 seconds.
- Completed by changing the reusable `SuggestionBadge` default `intervalMs` to `7000`.
