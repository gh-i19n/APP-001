# ADR-011: Define service deliverables in provider-service forms

## Status

Proposed (implemented for review)

## Context

ADR-009 allowed a free-text service completion check instead of a linked
deliverable and offered deliverable creation after saving a provider service.
The forms made that check look like the service's deliverable, even though it
did not capture an output owner, acceptance criteria, or due date. The generic
package deliverable form also asked users to choose a service.

## Decision

- Creating a provider service includes a structured service deliverable with a
  name, description, acceptance criteria, output owner, timing, due date, and
  acceptance settings. Both records save in one transaction.
- Editing a provider service shows its editable linked deliverables in the
  same form and allows another deliverable to be added. Submitted and settled
  outputs, and outputs owned by the current editor, remain read-only according
  to the existing authorization rules. Service and output changes save in one
  transaction.
- The standalone deliverable form creates a package-level output unless it was
  opened from a specific service. It has no service picker. Editing a
  deliverable preserves its existing service link.
- Package review requires each active provider service to have at least one
  linked deliverable or a non-empty service completion check, as defined by
  accepted ADR-009. The completion check remains an alternative for services
  with no separate handover output; it is not treated as a deliverable.
- A service may have several linked deliverables. Adding more does not change
  the provider relationship or the acceptance history of existing outputs.

## Consequences

- Older package drafts that have a service completion check remain eligible
  for review without adding a linked deliverable.
- Template-generated services may initially lack both an output owner and a
  completion check, so their package remains a draft until the planner defines
  an acceptance route.
- Existing service and deliverable API callers may omit the new nested fields;
  provider-service forms submit them to save the combined change atomically.
- Deliverable edit authorization remains enforced for every existing output
  included in a service edit.
