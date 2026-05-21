# Current Feature Context

**Feature Name**: Planning phase polish — overview status and completion gaps
**Status**: In Progress
**Started**: 2026-05-21T09:44:57+01:00
**Completed**:

## Goal

Close the visible planning experience gaps before moving to the next Plan Engine backend phase.
The first blocking item is the planning overview status UI, which currently does not present the
100% readiness and lock-ready state clearly enough for planners.

## Scope

- Inspect the planning overview screen and current snapshot-driven status components.
- Redesign the planning overview status/lock-readiness area with clearer planner-facing hierarchy.
- Keep the UI backed by existing Planning Snapshot fields and existing mutations/routes.
- Identify the remaining planning-phase gaps as a concrete backlog before the next backend phase.
- Run frontend typecheck/lint and diff hygiene checks.

## Acceptance Criteria

- [x] Planning overview status UI clearly explains readiness, blockers, and lock state.
- [x] Lock plan action appears in a planner-appropriate location with clear supporting context.
- [x] Existing Planning Snapshot data remains the source of truth; no frontend-only readiness logic drift.
- [x] Remaining planning-phase gaps are listed before moving to the next Plan Engine phase.
- [x] App frontend checks pass; workspace UI package has unrelated validation blockers recorded below.
- [ ] Final handoff lists changed and created files.
- [x] State files are checkpointed.

## Outcome

In progress. Planning overview overflow/layout fix completed on 2026-05-21T14:05:45+01:00.

- Replaced the compact planning overview status metrics with a dedicated Planning Status panel.
- Moved lock-plan decision context into the overview using Planning Snapshot lock readiness.
- Wired overview locking through `useLockPlanningSnapshotMutation`, matching the graph lock path.
- Replaced the old lock screen with a Planning Snapshot-driven handoff screen.
- Changed sidebar and blueprint review lock actions to route through `/planning/lock` instead of
  directly changing event status through the older event-status mutation.
- Fixed the sidebar Lock plan route to use the actual route `eventId`, not the display blueprint id.
- Added a planner cockpit guide that makes the workflow explicit: assumptions, generation,
  readiness, and lock handoff.
- Reordered the overview so page context comes first, followed by cockpit guide, status,
  generation/next action, expectations, and checklist.
- Updated the Plan Engine generator copy and framing so it reads as the assumptions/generation
  step inside the cockpit flow.
- Adjusted the planning overview to a grid/brick layout to reduce vertical scrolling.
- Updated the cockpit step tiles to use the dark expectation-card treatment while keeping the
  parent cockpit card in the normal page theme.
- Reworked the overview grid breakpoints and shrink behavior after browser feedback showed
  sidebar panels overflowing.
- Kept the cockpit parent in the normal page theme and constrained the dark treatment to the
  step tiles.
- Reduced forced multi-column layouts inside sidebar panels so step tiles, expectation metrics,
  checklist actions, and status metrics wrap cleanly.

## Remaining Planning-Phase Gaps

- Plan Engine completion still needs a product definition: what the user should see after generation,
  readiness, locking, and coordination handoff.
- Planning overview still needs a full workflow pass across generator, expectations, checklist,
  next action, graph, and service tables so it behaves like one planner cockpit.
- Browser QA should verify the 100% Corporate Product Launch flow across overview, graph, lock,
  and coordination entry.

## Verification

- `pnpm --dir client/apps/eventorch-app typecheck` — passed.
- `pnpm --filter eventorch typecheck` — blocked by existing `@eventorch/ui` unresolved
  `@workspace/ui/...` imports and implicit `any` errors before the app patch failed.
- `pnpm --filter eventorch lint` — app lint passed, workspace run blocked by existing
  `@eventorch/ui/src/lib/select-dropdown/combo-box.tsx` unused `triggerClassName` warning.
- `git diff --check` — passed.

## Files Created

- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-cockpit-guide.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-status-panel.tsx`

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `.ai/state/loop-status.md`
- `client/apps/eventorch-app/src/modules/events/_views/planning/blueprint-review.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/event-type-expectations.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/lock-blueprint.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/plan-engine-generator.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-overview.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-setup-checklist.tsx`
- `client/apps/eventorch-app/src/modules/events/components/event-sidebar-content.tsx`
