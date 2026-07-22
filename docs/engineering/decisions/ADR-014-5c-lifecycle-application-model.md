# ADR-014: The 5C event lifecycle is the application model

- **Date**: 2026-07-09
- **Status**: Accepted — supersedes ADR-013-product (2026-06-14, "Event operating workspace is the canonical product strategy") entirely, and the remaining lifecycle/navigation portions of ADR-012. ADR-013-backend (2026-06-13, "Backend layer discipline") is a different decision that shares the number by accident and remains fully in force.

## Context

A restructure of the entire application model was directed, explicitly discarding the capability-scoped primary navigation, the persistent-war-room framing of Coordination (ADR-012), and the V64 concurrent per-phase activation model as distractions. A UI inventory found the existing shell noisy for structural reasons: three entry points for the same Service record, two permanent 391px rails duplicating nav concepts, eight mixed-abstraction top-level items, dead legacy routes, and internal jargon (UoB, Orchestration, Coordination Handover) leaking into planner-facing labels.

## Options considered

1. Keep the capability-scoped nav and declutter within it — rejected by explicit direction.
2. Implement the full 5C proposal literally (~67 leaf views across five stage trees) — rejected; it reproduces the noise with new labels and has no home for promotion/marketing.
3. Adopt the 5C lifecycle as the application model — domain structure, state machine, navigation, and progress framework — with a hard noise discipline and a one-home-stage-plus-projections rule for every business capability. **Accepted.**

## Decision

- **Lifecycle**: `EventStage` = `CONCEPT → COORDINATION → CONTROL → CULMINATION → CLOSEOUT`, each with its own `StageStatus` (`NOT_STARTED · IN_PROGRESS · READY_FOR_GATE · COMPLETE`) and an explicit exit gate. `currentStage` is derived. Stages are places, not locks — always navigable.
- UI labels are the strict 5 Cs.
- Sequencing is full-stack: the backend stage model (migration mapping V64 phase states onto stage states, gate endpoints, generalized stage-readiness engine) lands before the new frontend shell. No adapter over the old phase columns — the legacy phase model is synced *from* the new one, not bridged.
- Control launches minimal: Control Centre (exceptions) + Risks (relocated) + Approvals (generalized); Budget Control and Change Requests follow later.
- Capabilities keep one home stage with projections elsewhere; one service surface (`/events/:eventId/services/:serviceId`); navigation shows only built views with at most six sub-items per stage; cross-cutting capabilities (`WorkItem`, notifications, comments, activity, permissions) are built once and consumed by every stage.
- Canonical doc: [`docs/product/event-lifecycle-workspace.md`](../../product/event-lifecycle-workspace.md). The former strategy is quarantined at `depricated/docs/product/event-operating-workspace.md`.
- Promotion is not a stage: marketing/comms build-up is a Coordination workstream; event-day guest operations live in Culmination.
- Amendment (2026-07-22): Budget is one shared financial spine at `/events/:eventId/budget`, not a Coordination navigation child. Concept projects the accepted estimate, Coordination develops the plan, Control governs variance, Culmination records live spend, and Closeout reconciles the same records.

## Consequences

**Pros**: navigation mirrors the planner's mental model and doubles as the progress framework; every view gets one unambiguous home; Culmination and Closeout become named build targets instead of an overloaded "Delivery"; the projection rule prevents five disconnected mini-apps.

**Cons**: the V64 phase columns and activate/complete endpoints become legacy (immutable but superseded); the Plan/Delivery shell, its navigation constants, both persistent rails, and the phase-chip UI must be quarantined; product-doc-derived tests and links need updating.

**Risks**: Control ships thin and must not be padded with placeholder pages; the sequential stage display must not regress real overlapping work — stage statuses gate nothing, they only report.

The tool-ownership/capability-layer backend model and ADR-013-backend (backend layer discipline) are unaffected by this decision.

---
*Source: `.ai/memory/decisions.md`. See [`decisions/README.md`](./README.md) for the full ADR index and [`engineering-stories.md`](../engineering-stories.md) for the narrative version of how the project arrived here.*
