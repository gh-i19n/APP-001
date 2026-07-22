# ADR-013 (product): Event operating workspace is the canonical product strategy

- **Date**: 2026-06-14
- **Status**: **Superseded** by [ADR-014](./ADR-014-5c-lifecycle-application-model.md) (2026-07-09). Preserved here as real history, not as guidance. (Note: an unrelated *backend*-architecture decision from the day before, 2026-06-13, also carries the number 013 — see [`ADR-013-backend-layer-discipline.md`](./ADR-013-backend-layer-discipline.md) and the disambiguation note in the [decisions index](./README.md).)

## Context

The application had strong planning intelligence, but its views, tools, team records, token-review pages, and lifecycle surfaces did not form a continuous collaboration-and-delivery loop. The prior strategy (ADR-012) overemphasized plugin registries and a graph-centered "war room" before establishing shared work, contextual communication, persistent client/vendor collaboration, and complete lifecycle continuity.

## Options considered

1. Continue expanding the plugin/tool catalogue.
2. Replace Eventorch with, or embed, a complete project-management platform.
3. Preserve the planning intelligence and assemble it into one event operating workspace with shared work, collaboration, delivery, finance, and history. **Accepted (at the time).**

## Decision (as originally made)

Adopt an "event operating workspace" as the only major product goal, built around the loop:

```
Brief → Plan → Decisions → Assigned Work → Vendor Delivery → Live Execution → Financial Closeout → Learning
```

Preserve Understanding of the Brief, Big Idea, clarification questions, workstreams, services, risks, dependencies, readiness, and approvals as the planning-intelligence layer. Implement first through the clarification-question vertical workflow.

## Consequences (as originally understood)

- Event Overview, My Work, Activity, and a shared service workspace become higher priority than new specialist tools.
- Coordination is an operational workspace that may include dependency views; the graph is not the workspace itself.
- Planner, team, client, and vendor surfaces project shared domain records through role-specific permissions.

## Why it was superseded

A month later, a UI inventory under ADR-014 found the resulting shell had become noisy in practice — three entry points for the same Service record, duplicated navigation rails, mixed-abstraction top-level items, and internal jargon leaking into planner-facing labels. ADR-014 replaced the operating-loop framing with the 5C lifecycle model as the application's actual structural backbone. The planning-intelligence preservation goal carried forward unchanged; the *navigation and structural* strategy did not.

---
*Source: `.ai/memory/decisions.md`. See [`engineering-stories.md`](../engineering-stories.md) for the full three-strategy narrative this ADR is part of.*
