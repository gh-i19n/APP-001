# Current Feature Context

**Feature Name**: Brief-first living form refactor
**Status**: Complete
**Started**: 2026-05-24T13:24:06+01:00
**Reference**: User reset — all previous outstanding tasks are invalid.

## Scope

Refactor Eventorch so the professional event brief becomes the primary source of truth.
This slice is limited to the planning phase only.
The brief should shape a living planning form and drive planning outputs.

## Active Direction

- Treat pasted/uploaded event briefs as first-class planning input.
- Extract structured sections and fields from the brief.
- Group extracted content into planning sections only for this slice.
- Render a dynamic brief-shaped planning form instead of relying on a tiny fixed event form.
- Keep AI as interpreter/proposer only; backend validation and state transitions remain authoritative.

## Acceptance Criteria

- [x] Old outstanding ADR-007 Slice 2 loop is no longer the active task.
- [x] Architecture decision recorded for brief-first living form.
- [x] Backend exposes a structured planning brief/living-form representation from raw brief input.
- [x] Frontend renders the generated planning living form from the brief.
- [x] Planning sections and extracted planning fields are visible from the brief output.
- [x] Existing plan generation remains functional while this refactor is introduced incrementally.
- [x] Verification commands run and results recorded.
- [x] Plan overview reflects the brief-shaped planning data.
- [x] Event aggregate owns the brief as durable domain state.
- [x] Planning snapshot reads brief state from Event, not proposal response or description workaround.
- [x] Planning UI is simplified around saved brief -> planning overview -> services.
- [x] Verification commands run and results recorded for the stabilizing refactor.
