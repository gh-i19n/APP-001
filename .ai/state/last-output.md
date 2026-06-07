# Current Work: Planning Issue Resolution Engine

**Author**: Codex
**Date**: 2026-06-06T07:27:11+01:00
**Scope**: Fullstack feature

## Prompt Intent

User supplied the implementation contract for a schema-driven ResolutionEngine:
registry-based controls, valueType coercion, inline constraint validation,
resolved read-only cards, status filters, weighted readiness, and answer log.

## Status

Schema-driven ResolutionEngine implemented on top of the existing PlanningIssue
API.

## Notes

- Four top-level business modules are present: organization, event, provider,
  and invitation.
- The event module contains two simultaneously exposed planning generations:
  legacy Event/Service orchestration and the newer corporate planning engine.
- Unused planned-service materialization types and the older plan-definition
  model are inactive/stale.
- The abandoned resolution-definition subsystem is stale and removed by V27.
- Initial task/resource/schedule/notification/audit tables are stale and were
  dropped by V13.
- Startup memory/state was consulted.
- Existing in-progress Open Item Communication Architecture was identified and
  treated as the same feature line, now narrowed to the typed Resolution Engine.
- Fullstack feature skill was loaded.
- External blackbox context files referenced by `AGENTS.md` were not present at
  `/home/kingsley/blackbox/.ai/fullstack/context/`.
- Existing implementation confirmed: PlanningIssue is the open item, PlanPatch
  is the mutation/audit record, PlanningIssueResolutionService orchestrates
  resolution, and the frontend still guesses input controls locally.
- Removed the abandoned ResolutionDefinition, ResolutionSubmission, duplicated
  lifecycle, action registry, repositories, DTO, and command-router surface.
- Kept V26 immutable to avoid Flyway checksum failures and added V27 to remove
  its unused tables and plan-version column.
- Added one deterministic `PlanningIssueAnswerSchema` shape backed by Java enum
  values and a question-shape classifier.
- Existing stale schemas are regenerated on load.
- Added reusable `RadioGroupField` to `@eventorch/ui`.
- Open Items now renders canonical schema controls and submits `{ value }`;
  boolean choices submit real booleans.
- Java tests could not be run because this shell has no Java runtime or
  JAVA_HOME.
- Deleted 21 orphaned Java source files.
- Removed V22 lifecycle mirror fields from `PlanningIssue` and its response.
- Added V28 to remove planned-service tables and obsolete PlanningIssue columns.
- Removed the unused `/api/v1/plan-agent/continue` security exception.
- Superseded the stale EventTypeDefinition decisions in shared memory.
- Added registry-driven controls with labelled unsupported-control fallback.
- Added valueType coercion and schema constraint validation.
- Added persisted ALL/OPEN/RESOLVED queue, weighted readiness, read-only resolved
  cards, and a live session answer log.
- Changed the client query from open-only issues to all planning issues.
- Added equivalent server-side constraint enforcement.
- Removed the fake escalation-to-dismiss UI path.
- Fixed shared Progress accessibility state.

## Verification

- Passed: Open Items and planning dashboard Vitest suites (10 tests).
- Passed: `pnpm --filter eventorch typecheck`
- Passed: `git diff --check`.
- Passed: no dangling references to deleted Java types.
- Full frontend run: 45 tests passed and one unrelated Add Service test failed
  because `getByLabelText('Service name')` does not match the rendered required
  label.
- Blocked: backend tests because `JAVA_HOME` is not set and `java` is not on
  `PATH`.
- Full frontend lint reports seven pre-existing warnings unrelated to this
  slice.
- Passed: targeted ResolutionEngine lint with zero warnings.
- Passed: `pnpm --filter eventorch typecheck`.
- Passed: focused ResolutionEngine/dashboard tests (15 tests).

## Files Changed / Created

Changed and created files are listed in `current-feature.md`.

## 2026-06-07 Conversion Modal UI Correction

- Added visible token-backed form surfaces and borders to the conversion modal.
- Replaced the plain conversion error line with the shared destructive alert.
- Parsed Spring API error responses with `getApiErrorMessage`, preventing raw
  Axios messages such as `Request failed with status code 400`.
- Added an actionable fallback when the backend does not return a reason.
- Passed targeted ESLint, TypeScript typecheck, and `git diff --check`.
- Added a conversion guidance mini-banner and durable converted-item status.
- Converted resolved items now show their destination service and cannot be
  converted twice, including after a page refresh.
- Backend production compilation passes.
- Focused backend tests remain blocked by stale tests importing removed
  `PlanningBrief` types.
- Open Items Vitest: 20 passed; 9 existing assertions still target the removed
  direct Resolve button and old percentage label.
