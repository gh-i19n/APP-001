# Current Feature Context

**Feature Name**: Planning graph edge labels
**Status**: Complete
**Started**: 2026-05-19T19:42:18+01:00
**Completed**: 2026-05-19T19:43:28+01:00

## Goal

Make Planning Graph dependency edge labels reflect runtime resolution state.

## Scope

- Show `Resolved` for blocking relationships whose upstream service is already satisfied.
- Keep active critical blockers labeled as `Critical`.
- Preserve visible relationship labels for unresolved non-critical dependencies.

## Acceptance Criteria

- [x] Resolved blocking relationships show `Resolved` instead of `Critical`.
- [x] Active critical blockers still show `Critical`.
- [x] Frontend type/lint checks pass.

## Outcome

Implementation completed at 2026-05-19T19:43:28+01:00. Resolved blocking relationships now show
`Resolved` on graph edges and use success styling, while active critical blockers continue to show
the critical relationship label.
