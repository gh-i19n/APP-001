# ADR-006 — Event Sourcing Readiness

**Status**: Accepted
**Date**: 2026-05-08

## Context

Event sourcing (full CQRS with event store) was identified as a desirable architecture for the
platform's long-term evolution. However, implementing event sourcing from day one adds
significant complexity for a 2-person team building an MVP in 6 months.

The decision needed: defer full event sourcing, but design the system so migration is possible
without a complete rewrite.

## Decision

**Design with event-sourcing-friendly patterns. Use traditional CRUD for MVP.**
**Adopt full event sourcing + CQRS at Scale phase (18–36 months) when the benefits justify the cost.**

## Event-Sourcing-Friendly Patterns (Implemented in MVP)

### 1. Immutable Audit Log (Precursor to Event Store)

The `audit_records` table already records every state change with before/after diffs. This is
NOT a full event store, but it provides the raw material for reconstructing state at any point
in time. When we migrate to event sourcing, these audit records become the initial event stream.

### 2. Idempotent State Transitions

All task state transitions are idempotent. A state change from `IN_PROGRESS → COMPLETED` is
validated against the current state — if the task is already `COMPLETED`, the operation is a no-op.
This is a prerequisite for event sourcing replay (replaying events must not change state).

### 3. Explicit Domain Events (Spring Application Events)

State changes emit `TaskCompleted`, `TaskBlocked`, `EventStatusChanged` Spring Application Events.
In the monolith, these are in-process. When we migrate to event sourcing, these become the event
types stored in the event store. The transition is mechanical — replace `ApplicationEventPublisher`
with `EventStore.append()`.

### 4. Task State as Source of Truth

Task `status` is the authoritative field. There are no secondary "computed" fields that could
drift from the event stream. When we move to event sourcing, the event stream becomes the
source of truth, and the task status becomes a projection.

### 5. Append-Only for Audit

The `audit_records` table is already append-only with no UPDATE/DELETE permissions. When we
migrate to event sourcing, the event store inherits this constraint.

## Migration Path (Post-MVP)

### Phase 1: Introduce Event Store (Growth phase, 12–18 months)

1. Add `domain_events` table alongside `audit_records`
2. On every state change, write BOTH an audit record (human-readable) AND a domain event
   (machine-readable, for replay)
3. Run both systems in parallel — CRUD remains authoritative

### Phase 2: Projections (Growth phase, 18–24 months)

1. Build read-side projections from the event stream (materialized views for queries)
2. Compare projections against CRUD data for consistency
3. Switch read paths to projections once confidence is gained

### Phase 3: CQRS Cutover (Scale phase, 24–36 months)

1. Event store becomes the source of truth
2. CRUD writes → event appends
3. Read models are projections from the event stream
4. Audit records built from domain events (no separate audit writes needed)

## Why Not Event Sourcing Now

| Concern | Impact on MVP |
|---|---|
| **Complexity** | Event sourcing adds: event versioning, upcasters, projections, snapshots, replay infrastructure. 2 developers cannot absorb this AND deliver MVP features. |
| **Debugging** | Replaying events to understand state is harder than `SELECT * FROM tasks WHERE id = ?`. At MVP stage with paying customers, debugging speed matters. |
| **Schema evolution** | JSON-serialized events require versioning and upcasters when the event shape changes. In MVP, the domain model is evolving rapidly — this would slow iteration. |
| **Tooling maturity** | Event sourcing tooling (Axon Framework, EventStoreDB) is less mature than Spring Data JPA. Fewer Stack Overflow answers, fewer production references. |
| **Hiring** | If we hire post-MVP, finding developers with event sourcing experience is harder than finding developers with JPA experience. |

## Consequences

### Positive
- Future migration path is clear and planned
- Idempotent state transitions (good practice regardless of event sourcing)
- Immutable audit log serves dual purpose until cutover

### Negative
- Running audit log AND future event store creates redundancy in Growth phase (acceptable —
  audit log serves compliance needs while event store serves technical replay needs)
- Domain events must be carefully designed from day one to avoid breaking changes when
  they become persistent

## Related Decisions

- ADR-002 — Workflow Execution Strategy
- Domain Model — Audit Aggregate
