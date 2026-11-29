# ADR-012: Keep package template outputs at their proper scope

## Status

Proposed (implemented for review)

## Context

The package starting points defined provider services and deliverables as
separate lists. Creating a package from one of these templates saved every
deliverable at package level, even when it was the expected handover from a
specific provider service. Those services then lacked the linked output or
service-level completion check required by ADR-009. The draft's “Costs &
suppliers” tab also described neither its contents nor the new output link.

## Decision

- A template service can include one or more named service deliverables, or a
  service-level completion check when no separate output is handed over.
- The reviewed package draft edits service deliverables inside their provider
  service. Package-level deliverables remain in Work & outputs and carry no
  service link. The middle tab is named Provider services.
- Template outputs initially belong to the selected Package Lead and use the
  package's Ready by date. The package workspace can refine ownership, timing,
  and acceptance settings after creation.
- Package creation saves each service with its linked deliverables in the same
  transaction. Completing an older draft template adds missing outputs against
  the matching service and checks package-level outputs separately. It does
  not repurpose or delete existing outputs.
- A submitted or approved package is opened for review rather than offered an
  immediate template completion action. Its governing workflow must return it
  for changes before missing template records are added. The existing
  PLANNED-to-DRAFT return action is accepted by lifecycle validation.

## Consequences

- New template packages have a defined acceptance route for every proposed
  provider service and retain independent package-level outcomes.
- Older approved packages keep their historical output links until they are
  reopened and corrected through the package workflow. A previous package-level
  output with the same name as a new service output remains a separate record.
- Existing API callers that omit nested service outputs and the optional
  deliverable description remain compatible; such services still need an
  acceptance route before package review.
