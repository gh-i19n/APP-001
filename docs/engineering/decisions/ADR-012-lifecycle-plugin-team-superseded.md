# ADR-012: Event lifecycle, plugin architecture, and team dimension

- **Date**: 2026-06-09
- **Status**: **Superseded** — lifecycle and "war room" portions by [ADR-014](./ADR-014-5c-lifecycle-application-model.md) (2026-07-09); other portions by [ADR-013-product](./ADR-013-product-event-operating-workspace-superseded.md) (2026-06-14) where they conflicted. The team-perspective model (Planner/Team Member/Vendor/Attendee) carried forward conceptually into ADR-014's role model. Preserved here as real history, not as guidance.

## Context

ADR-007 had modeled `COORDINATION` as a third sequential lifecycle phase (`PLANNING → COORDINATION → EXECUTION`) with a five-slice migration to split service-status enums. Three deeper gaps emerged from modeling the lifecycle against real-world event-planning workflows:

1. **Lifecycle gap** — `COORDINATION` as a sequential gate forced planners through a commitment phase before execution, which doesn't match how teams actually work; the vendor relationship flows naturally from proposal to portal response without needing a lifecycle gate.
2. **Tool architecture gap** — no formal model existed for how business "plugins" (feature modules) were scoped and resolved; tools were implicitly tied to views with no registry contract.
3. **Team dimension gap** — all tools were accessible by any authenticated user, making the model single-planner-centric, when real event execution requires a distributed team with per-service ownership, a separate vendor portal, and a public attendee surface.

## Options considered

1. Keep ADR-007's sequential `COORDINATION` phase and five-slice migration — rejected; coordination is continuous, not time-boxed, and the migration blast radius was no longer justified.
2. Drop coordination entirely — rejected; the cross-phase graph view was seen as a key product differentiator.
3. Reframe `COORDINATION` as a persistent "war room," introduce a three-scope plugin registry, and add an explicit team dimension. **Accepted (at the time).**

## Decision (as originally made)

Three interconnected decisions locked together:

**1 — Lifecycle**: four sequential phases (`PLANNING → PROMOTION → EVENT_DAY → POST_EVENT → COMPLETED | CANCELLED`) plus `COORDINATION` as a persistent, always-accessible "war room" view — not a sequential phase. `EventStatus` (phase anchor) was separated from a proposed `EventOperationalStatus` (state within the current phase).

**2 — Plugin architecture**: three planner-side scope registries (`eventPluginRegistry`, `phasePluginRegistry`, `servicePluginRegistry`), each resolving a different tool scope, plus two external surfaces (vendor portal, public attendee promotion surface) outside the registries entirely.

**3 — Team dimension**: four access perspectives — Planner (full access), Team Member (scoped to assigned services), Vendor (portal only), Attendee (public promotion surface only) — with `service.ownerId` as the assignment mechanism binding a service to a team member.

## Consequences (as originally understood)

**Pros**: `COORDINATION` becomes a genuine differentiator with no direct competitor equivalent; the team model matches real-world distributed event execution; the plugin registry is clean and independently shippable per scope.

**Cons**: required an `EventStatus`/`EventOperationalStatus` schema split; `service.ownerId` needed a new nullable column; team-member scoping needed permission checks across all service-level APIs.

**What it replaced**: ADR-007's `PlannedService` aggregate, `ServiceCommitment`, status-enum split, and `CoordinationSnapshotService` were abandoned in favor of reading coordination state directly from workspace-tool outputs — no separate coordination aggregate.

## Why it was superseded

ADR-014 discarded the persistent-war-room framing and the plugin-registry model as sources of UI noise (found via direct inventory: duplicated navigation rails, multiple entry points for the same record). The 5C lifecycle became the single application model instead of a plugin-scoped one. The team-perspective concept survived conceptually into ADR-014's role model (Planner / Team Member / Client / Vendor), but the three-registry plugin architecture did not.

---
*Source: `.ai/memory/decisions.md`. See [`engineering-stories.md`](../engineering-stories.md) for the full three-strategy narrative this ADR is part of.*
