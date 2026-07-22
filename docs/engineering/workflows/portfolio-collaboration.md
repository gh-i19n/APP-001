# Cross-Event Portfolio Collaboration ("My Work" / "Needs Attention")

## Business Problem

A planner or lead running multiple events at once needs one place to see everything demanding their attention — overdue work items, unassigned conflicts, events at date-risk — without opening each event individually. This is currently in active development (uncommitted on the working branch as of this audit).

## Technical Complexity: Senior-level

Extends the existing *per-event* `WorkItem`/`PlanningIssue` collaboration model to organization-wide scope without duplicating it. `PortfolioWorkService` is deliberately kept as its own service — not folded into `EventService` or `EventCollaborationService` — specifically to avoid a circular dependency (`EventService` already depends on `EventCollaborationService` for lifecycle side effects). `PlanningIssue` has no `organizationId` column, so the org-wide query is a documented JPQL join through `Event` rather than a schema change. On the frontend, `needs-attention-widget.tsx` folds four independent signal sources (stage-gate readiness, blocked services, unresolved org-wide conflicts, date risk within a 14-day window) into one prioritized row per event.

## Engineering Concepts Demonstrated

- Extending a bounded context without violating its own dependency graph
- Cross-aggregate read-model composition
- Multi-signal prioritization/aggregation UX
- JPQL joins as a pragmatic alternative to a schema change

## Portfolio Value

**High.** A genuinely good "extending a model without breaking its boundaries" story, and because it's still in progress, it's a good candidate for a "how I designed this" narrative written while the reasoning is fresh — see [`../engineering-stories.md`](../engineering-stories.md).
