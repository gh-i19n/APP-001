# ADR-009: Provider service acceptance routes

## Status

Accepted

## Context

A provider service describes work to source and coordinate. A package
deliverable describes an outcome that can be handed over and accepted. One
service may have several deliverables, while some services have no separate
handover artifact. Package-level outcomes may also be produced by internal
work or span multiple services.

The optional service link on package deliverables supports these cases, but an
independent creation flow made it easy to leave provider work without an
acceptance route. Service completion also depends on its linked deliverables
being accepted or waived.

## Decision

- Creating a provider service offers a linked expected deliverable as the next
  step. The system does not invent a deliverable from the provider brief.
- A service may instead record a service-level completion check when there is
  no separate output to hand over.
- Before package review, every active provider service must have at least one
  linked deliverable or a non-empty service-level completion check.
- Package-level deliverables remain valid when they are not owned by one
  provider service.
- The service workspace shows the service's linked deliverables and any
  service-level completion check together.
- A service with a completion check moves through delivery and is accepted only
  after an authorized reviewer records how the check was met. That explanation
  is retained in the activity history.
- Provider award and lifecycle changes remain on their dedicated workflows;
  service creation cannot set a provider or lifecycle state directly.

## Consequences

- Existing package drafts with provider services but no linked deliverable or
  completion check must define one before submission.
- service_engagements.completion_check is nullable so existing records remain
  valid while drafts are being updated.
- The backend enforces the acceptance-route requirement; the workspace presents
  the same missing route as a readiness item.
