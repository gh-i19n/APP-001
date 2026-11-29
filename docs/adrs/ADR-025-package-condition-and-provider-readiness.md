# ADR-025: Derive package condition and require provider commitments

## Status

Proposed (implemented for review)

## Context

Package lifecycle and package condition answer different questions. The
lifecycle records governance progress; condition summarizes whether the package
is likely to meet its agreed outcome. Previously, condition was mostly a
manually stored package value, with only blocked tasks overriding it. Service,
deliverable, and overdue task issues could therefore appear in their own views
without affecting the package summary. Package acceptance also checked outputs
and decisions in the command guard, while its read model additionally required
provider engagements to be settled.

Coordination prepares the package and its provider arrangements for the event.
An agreed contract means a service is ready to be delivered; it does not claim
the supplier has performed or the planner has accepted the work.

This decision keeps ADR-013's separation between package planning checks and
delivery condition: a blocked child item still does not fail the package plan
review by itself. It supersedes ADR-013's statement that supplier progress is
separate from planning readiness; confirming terms is now an explicit package
submission requirement.

## Decision

- Keep package lifecycle and approval transitions explicit and independent
  from package condition. Child conditions never advance or roll back package
  lifecycle automatically.
- Calculate effective package condition on reads from the manually reported
  package condition and current child records. The most severe active condition
  wins: a blocked task or a manually blocked package is Blocked; an overdue
  service commitment, overdue task or output, output requiring changes, or
  rejected direct booking makes the package Needs attention. A manual package
  condition can raise the result but cannot hide a child issue.
- Do not treat normal future work, an in-progress task, a submitted output that
  is still within its due date, or a contracted service awaiting performance as
  unhealthy. Cancelled services are excluded from the active service set.
- Return the source record and an appropriate package tab with each derived
  condition signal so the planner can review the affected item directly.
- Require every active provider service to have confirmed terms before its
  package can be submitted for Lead Planner review. `CONTRACTED` or a later
  service state satisfies this check. Existing schedule, ownership, cost, and
  output checks still apply.
- Keep package acceptance explicit. Its command guard and read-model guidance
  both require every active provider engagement to be accepted or cancelled,
  every required output accepted or waived, and no open package decision.
- Feed service commitment exceptions into Control and use the same derived
  condition in event risk suggestions and dependency health signals.

## Consequences

- Package badges and summaries respond immediately when a service, task, or
  output changes; derived condition is not persisted as duplicate state.
- A planner cannot submit an externally delivered package while its provider
  terms remain unconfirmed. The checklist routes the planner to the affected
  service and explains the missing commitment.
- A reported package issue remains visible alongside child-derived issues.
  Clearing the reported condition does not clear an unresolved source record.
- A service that is contracted but not yet performed can be ready for the
  event without being marked delivered or accepted.
- Date-based condition signals require the event's local date to be available;
  when event time-zone information is missing, those signals are not inferred.
- No schema migration is required because derived condition is calculated from
  existing package and child records.
