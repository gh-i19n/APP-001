# ADR-010: Coordination dependency directions and scope

## Status

Accepted

## Context

Coordination stores package-to-package dependencies and service-to-service
dependencies as separate relationships. Service dependencies were restricted
to a single package, even though the handoff may connect services owned by
different packages in the same plan. The package workspace also showed a
service dependency only when both endpoints belonged to the current package.
That hid cross-package handoffs from one side of the relationship.

The dependency graph is used for planning and follow-through. Its writes must
validate against a consistent view of the current graph, and a handoff must
state what the supplying service or package needs to provide.

## Decision

- A dependency is directed from the supplying work to the dependent work.
- Package membership remains grouping and ownership; it does not create a
  dependency.
- Package dependencies connect packages in one Coordination plan.
- Service dependencies may connect services in one Coordination plan, whether
  those services belong to the same package or different packages.
- A package workspace lists service dependencies touching any service in that
  package and identifies both services by name and package.
- Creating a dependency requires a plain-language handoff description.
- Event dependency managers may manage cross-package handoffs. A package-scoped
  manager may create or settle only a handoff whose endpoints are both in the
  assigned package. Assignment does not widen access.
- Dependency graph writes and status changes lock the Coordination plan before
  cycle validation. A waived service edge may be replaced by a new edge while
  its history remains stored.
- Reactivating a waived edge repeats the cycle check.

## Consequences

- Service dependency requests derive package ownership from the selected
  services instead of trusting a redundant successor package identifier.
- Cross-package service handoffs appear in both affected package workspaces and
  in the dependency graph.
- Package and service dependency graphs are cycle-checked independently. A
  unified stage-aware graph, handoff evidence, needed-by timing, and readiness
  effects remain future work; service target dates alone do not provide a
  reliable work duration.
- Existing waived service dependencies remain as history, while a partial
  unique index prevents duplicate non-waived edges.
