# Current Feature Context

**Feature Name**: Bugfix — Plan Agent Natural Non-Planning Responses
**Status**: Done
**Started**: 2026-05-22T19:00:02+01:00
**Completed**: 2026-05-22T19:04:03+01:00

## Bug

After the structured interpreter refactor, Plan Agent response composition is too deterministic for every turn. General product questions such as `what does this app do?` would be forced into intake-style missing-field responses.

## Affected Scope

- Backend Plan Agent response policy.

## Acceptance Criteria

- [x] Non-planning questions can use AI advisory reply when available.
- [x] Deterministic missing-field responses are used only when the turn is planning-context intake.
- [x] If AI is unavailable, app questions get a safe deterministic fallback answer.
- [x] Regression test covers `what does this app do?`.
- [x] Regression test covers repeated greetings when the UI sends back an empty draft.
