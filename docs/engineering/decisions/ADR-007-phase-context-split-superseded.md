# ADR-007: Split planning, coordination, and execution into distinct phase contexts

- **Date**: 2026-05-23
- **Status**: **Superseded** by [ADR-012](./ADR-012-lifecycle-plugin-team-superseded.md) (2026-06-09). Preserved here as real history, not as guidance.

## Context

Feedback from a working event planner surfaced that the original Plan Phase was doing the job of three separate phases at once. Concrete evidence at the time: `PlanningSnapshotService` computed provider-assignment status, vendor-confirmation gates, and execution status inside the same read that returned the plan blueprint; a single `ServiceStatus` enum (`NOT_ASSIGNED → ASSIGNED → CONFIRMED → IN_PROGRESS → BLOCKED → COMPLETED`) carried planning intent, coordination commitment, and execution health on the same row; creating a service during planning immediately sent a live provider invitation, entangling blueprint design with vendor coordination.

## Options considered

1. Keep the unified planning snapshot and just rename UI sections — rejected as superficial.
2. Extract coordination into a sibling module in one shot — rejected as too high blast-radius for the project's established slice-by-slice cadence.
3. Phase-gated split via incremental, independently-shippable slices: trim the planning snapshot, introduce a separate `PlannedService` aggregate, build a real coordination context, split the status enum, then add AI plan-synthesis last. **Accepted (at the time).**

## Decision (as originally made)

Planning, coordination, and execution become three distinct contexts — planning owns *design*, coordination owns *commitments*, execution owns *live delivery*. Service lifecycle splits into three enums (`PlannedServiceState`, `CommitmentState`/`CommitmentReadiness`, `DeliveryState`/`DeliveryHealth`). A five-slice migration plan was specified, ending with a destructive column-split migration only after coordination code had consumed the new columns for at least one release (to preserve rollback safety).

AI placement per phase (all typed, all with Java fallbacks, consistent with [ADR-006](./ADR-006-ai-as-interpreter-not-authority.md)): brief extraction, blueprint-shaping plan synthesis, per-service requirement generation, and change-impact analysis — never mutating the database directly.

## Consequences (as originally understood)

**Pros**: each phase gets one job and one snapshot; a plan can be handed off once its *shape* is right, without also completing all coordination work first.

**Cons**: a five-slice migration spanning multiple sprints, with an intermediate state where the `Service` table is renamed-but-not-yet-split.

**Risks flagged at the time**: the enum-split migration (Slice 4) was identified as the only destructive step and gated behind a full release of read-only validation first.

## Why it was superseded

Slice 1 shipped, but before the later slices landed, deeper modeling work (ADR-012) concluded that `COORDINATION` as a sequential, time-boxed phase didn't match how planners actually work — the vendor relationship is naturally continuous, not a gate to pass through. ADR-012 abandoned the `PlannedService`/`ServiceCommitment` aggregate split entirely in favor of reading coordination state directly from workspace-tool outputs, with no separate coordination aggregate.

---
*Source: `.ai/memory/decisions.md`. See [`engineering-stories.md`](../engineering-stories.md) for the full three-strategy narrative this ADR is part of.*
