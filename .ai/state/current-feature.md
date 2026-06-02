# Current Feature Context

**Feature Name**: Service Progress Completion Guard
**Status**: Complete

## Current Task

Fix the progress calculation so generated service details do not make every
service appear 100% complete before the planner explicitly marks the definition
complete.

**Started**: 2026-06-01T16:29:11+01:00
**Completed**: 2026-06-01T16:30:12+01:00

## Outcome

- Capped `REQUIRED` and `OPTIONAL` service progress at 60%, even when generated
  service details satisfy the definition-completeness buckets.
- Kept 100% available only for `SCOPED` / definition-complete services with full
  planning definition detail, or later lifecycle states.
- Added regression coverage so generated details cannot silently mark a required
  service complete.

## Verification

- `./gradlew test --tests org.i19n.eventorch.modules.event.application.extraction.catalog.ProgressCalculatorTest`: PASS

## Files Changed / Created

Changed:
- `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/ProgressCalculator.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/ProgressCalculatorTest.java`
- `.ai/state/current-feature.md`

Created:
- None

## Open / Carry-Over

- Root cause: generated service fields satisfy the field-completeness buckets,
  so status must gate 100% completion.
