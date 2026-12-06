# ADR-013: Separate planning readiness from delivery blocks

## Status

Accepted on 2026-12-06 by the repository owner.

## Context

Coordination treated package health, blocked tasks, and active blocking
dependencies as one `NO_BLOCKED_PACKAGES` baseline check. A new dependency is
active by default, even when it simply records the planned sequence. This made
successor packages look blocked in the timeline and could stop plan approval
before delivery had begun. Package submission also rejected blocked delivery
work, although submission reviews the plan rather than execution progress.

## Decision

- Coordination approval and package submission check planning completeness,
  ownership, dates, decisions, and commercial authority. Reported delivery
  blocks do not fail these gates.
- An active dependency is a planned prerequisite. Its status does not by
  itself prove a missed handoff or blocked execution. The timeline renders it
  neutrally and keeps the critical path as a scheduling signal.
- A reported blocked package health or task remains visible to the affected
  Package Lead and the Lead Planner during Coordination, separate from plan
  checks. After the baseline is approved, Control displays these as delivery
  exceptions with their recorded reasons and routes to the source work.
- The Control Centre page shows a pre-handover state until a baseline exists.
  Its blocked-package total counts distinct packages; the critical total
  continues to count individual exceptions.

## Consequences

- A planned predecessor can remain active while its successor package is
  submitted and the event plan is approved.
- A genuine delivery block can be reported early without being mistaken for
  unfinished package setup. Approval still requires all planning checks.
- Dependency breach detection remains a separate decision. It needs explicit
  evidence such as missed handoff dates or an owner report; an active link
  alone is insufficient.
