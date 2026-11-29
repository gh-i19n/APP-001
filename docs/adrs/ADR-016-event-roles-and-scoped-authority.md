# ADR-016: Event roles and scoped authority

## Status

Implementation decision, 14 October 2026. Runtime verification remains pending.

## Context

The event team currently stores one `eventRole` per person. Its broad Delivery
Lead tier has no clear operating owner in the Access Bank event. Meanwhile,
Package Lead is an accountable package assignment and provider service work
belongs to a named coordinator. The settings matrix describes only six legacy
permissions, while the API checks more specific actions. This makes the role
list hard to understand and permits an event-wide role to imply authority over
work the person was never assigned.

Organization roles govern organization membership and administration. They
are a separate boundary and are not event roles.

## Decision

- The event role catalogue explains six default responsibilities: Lead Planner,
  Package Lead, Service Lead, Collaborator, Reviewer, and Observer. Service Lead
  is the user-facing name for the person coordinating one provider service.
- Lead Planner is an event-wide assignment. Every event keeps at least one
  active Lead Planner. Among event roles, only the Lead Planner can approve
  the plan and supplier awards, make commercial commitments, and administer
  event roles. Organization-wide administration remains a separate policy.
- Package Lead is attached to a named delivery package. Service Lead is
  attached to a named provider service. Neither grants event-wide authority.
  A person may hold several scoped assignments at the same time.
- Collaborator, Reviewer, and Observer express basic event participation.
  Actual delivery changes and review decisions require the relevant package,
  service, task, or review assignment.
- A Lead Planner can create custom roles for this event from a bounded
  permission catalogue. Each custom role declares whether it can be assigned
  event-wide, to a package, or to a service. An active event member can hold
  multiple role assignments. Permissions are the union of applicable active
  assignments; resource-scoped grants never apply outside their named record.
- Custom roles cannot grant plan approval, supplier award approval, commercial
  commitment, or event-role administration. An organization administrator's
  existing full-event claim remains an organization policy; it is shown
  separately and does not turn organization membership into an event role.
- Authorization is evaluated on the server using active organization
  membership, event ownership, event membership, the role's grant, and its
  resource scope. The UI uses the server's effective permission result for
  navigation and controls. Unknown permissions and missing assignments deny
  access. Role edits and assignments are audited.
- Existing Delivery Lead assignments are migrated without silently deleting
  their access: each becomes an event-scoped legacy custom role with its
  existing operational grants. The default role catalogue and new invitation
  flows no longer offer Delivery Lead. Existing package and service
  assignments remain the authoritative source of their ownership.

## Consequences

This introduces event-owned role definitions and scoped role assignments,
plus a migration from the former Delivery Lead tier. The event People journey
must support role creation, permission selection, assignment, and removal,
including an explanation of the scope before saving. Existing role-dependent
API and UI paths need to use the same effective policy. A removed or inactive
member loses access immediately; a role in use is archived only after its
assignments are reassigned or removed. The Control Centre can be shown only
when an event-wide permission grants it.
