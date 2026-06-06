# Current Feature Context

**Feature Name**: Planning Issue Resolution Engine
**Status**: In Progress

## Current Task

Implement the schema-driven ResolutionEngine on the existing PlanningIssue
aggregate and server-backed resolution API. Rendering must use an extensible
control registry; coercion must use valueType; validation must use the parsed
schema; the queue must expose status filters, weighted readiness, persisted
resolved state, and a session answer log.

**Started**: 2026-06-03T08:30:00+01:00
**Updated**: 2026-06-06T07:27:11+01:00

## Acceptance Criteria

- `PlanningIssue` remains the only Open Item aggregate.
- `answer_schema_json` remains the only rendering and validation contract.
- Inactive persistence models, DTOs, enums, events, and configuration are gone.
- Applied migrations remain immutable; cleanup is performed by forward migration.
- Active event, corporate planning, provider, invitation, and security behavior
  remains intact.

## Notes

- Current cleanup is explicitly destructive and user-authorized.
- Removed the inactive planned-service persistence subsystem and its tables.
- Removed the unused plan-definition/form abstraction and readiness-rule model.
- Removed orphaned Open Item client-lifecycle DTOs and lifecycle mirror columns.
- Removed unused enums, domain event, request DTOs, phantom public security route,
  stale comments, and commented-out configuration.
- V28 normalizes obsolete PlanningIssue status values and drops stale storage.
- Removed the abandoned ResolutionDefinition / ResolutionSubmission parallel
  subsystem.
- `PlanningIssue.answer_schema_json` is now the only Open Item answer contract.
- The schema has one deterministic shape:
  `{ version, field: { key, label, valueType, control, required, placeholder,
  options, constraints } }`.
- AI-provided schema JSON is not rendered or trusted directly. Java classifies
  the question and normalizes any trusted answer-type hint.
- Existing non-canonical/stale schemas self-heal when issues are loaded.
- Boolean questions render reusable Yes/No radio controls and submit actual
  boolean values.
- Treat this as an architectural extension to the current plan engine, not a
  rebuild.
- Do not create a standalone `domain/resolution` subsystem disconnected from
  PlanningIssue, PlanPatch, and PlanningIssueResolutionService.
- Move frontend answer-control inference to backend-generated
  ResolutionDefinition data.
- The existing “What needs you” surface is expected to be upgraded or replaced
  with actionable Open Items.
- External blackbox context files referenced by `AGENTS.md` were not present at
  `/home/kingsley/blackbox/.ai/fullstack/context/`; proceed from project-local
  memory/state and code conventions.

## Outcome

Schema-driven ResolutionEngine implementation complete. The broader Open Item
feature remains in progress.

## Verification

- Passed: Open Items and planning dashboard tests (10 tests).
- Passed: `pnpm --filter eventorch typecheck`.
- Passed: `git diff --check`.
- Passed: static search found no remaining abandoned resolution subsystem
  references.
- Passed: whole-server reference scan found no remaining isolated plain
  records/enums from the removed subsystems.
- Full frontend run: 45 tests passed; one unrelated existing Add Service label
  query failed.
- Full frontend lint remains blocked by seven pre-existing warnings in dashboard,
  design-shell, hook, and service files.
- Backend tests remain blocked because Java is not installed/configured in this
  shell (`JAVA_HOME` unset and no `java` executable on `PATH`).
- Added a typed parser that always deserializes `answer_schema_json` afresh.
- Added a registry keyed by `control`; unknown controls render a labelled
  fallback and cannot crash the queue.
- Coercion is keyed only by `valueType`, including SELECT-to-NUMBER cases.
- Required, numeric, length, and pattern constraints validate inline.
- Resolution waits for the server mutation before showing read-only state and
  appending the session answer log.
- Queue filters ALL/OPEN/RESOLVED and computes weighted readiness.
- PlanningIssue queries now include persisted resolved items.
- Server validation now mirrors min/max/length/pattern/date constraints.
- Removed the stale UI escalation action that incorrectly called dismiss.
- Fixed the shared Progress component to expose its Radix value/accessibility
  state.
- Passed: targeted ESLint with zero warnings.
- Passed: frontend typecheck.
- Passed: ResolutionEngine and dashboard suites (15 tests).

## Files Changed / Created

Changed:
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `.ai/state/loop-status.md`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/plan-dashboard-helpers.ts`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/plan-dashboard.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/open-items-panel.test.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/open-items-panel.tsx`
- `client/apps/eventorch-app/src/modules/events/types/corporate-planning.ts`
- `client/packages/ui/src/lib/inputs/index.tsx`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/planning/AnswerSchemaValidator.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/planning/PlanningIssueResolutionService.java`

Created:
- `client/packages/ui/src/lib/inputs/radio-group-field.tsx`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/planning/PlanningIssueAnswerSchema.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/planning/PlanningIssueAnswerSchemaFactory.java`
- `server/src/main/resources/db/migration/V27__remove_abandoned_resolution_subsystem.sql`
- `server/src/main/resources/db/migration/V28__remove_inactive_planning_subsystems.sql`
- `server/src/test/java/org/i19n/eventorch/modules/event/application/planning/AnswerSchemaValidatorTest.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/application/planning/PlanningIssueAnswerSchemaFactoryTest.java`
- `client/apps/eventorch-app/src/modules/events/_views/planning/resolution-answer-log.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/resolution-engine-types.ts`
- `client/apps/eventorch-app/src/modules/events/_views/planning/resolution-field-registry.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/resolution-item-card.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/resolution-schema.ts`
