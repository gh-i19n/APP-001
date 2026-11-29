# ADR-017: Reviewed Coordination dependency setup

## Status

Accepted

[ADR-034](ADR-034-evidence-backed-preparation-handoffs.md) adds unselected AI reviews, durable evidence, specific preparation scope and explicit re-review of saved links.

## Context

Package and service handoffs can span packages. After package plans are approved,
the Lead Planner or another event-wide dependency manager needs a way to record
those links. A manually chosen setup path must lead to editable package work,
and AI output cannot silently become an authoritative dependency.

## Decision

- Prompt an event-wide dependency manager once all active package plans are
  approved. The manager may defer, set links manually in the event-wide
  Timeline & Dependencies workspace, or generate an AI suggestion draft.
- AI suggestions are stored for review. The manager chooses links, can change
  the blocking flag and handoff reason, and explicitly applies the selection.
- Review groups package links and service links separately. Each service link
  identifies both services and their owning packages; search and filters keep
  larger events navigable, while the footer counts selections across both
  groups. The link's direction and whether it blocks later work stay visible.
- Timeline & Dependencies is the single workspace for creating and reviewing
  package and service links. Package workspaces keep package decisions in a
  separate Decisions tab and route legacy dependency links to the timeline.
- Validate current package and service versions and dependency graph rules on
  the server before applying a draft. Do not use AI output as a direct write.
- A new package or a return to package planning invalidates a completed setup
  or saved AI review. The prompt returns after every active package is approved.
- A completed setup may be reopened for a new AI review by an event-wide
  dependency manager. Regeneration creates a review draft only; it does not
  change saved links. Package assignment does not grant event-wide dependency
  management.
- Display blocking prerequisites separately from coordination-only links in
  package, service, and timeline copy.

## Consequences

- Existing dependency records remain when setup is reopened; the manager
  reviews the changed scope and adds only missing handoffs.
- The workflow status records that a review occurred. It does not assert that
  every package requires a dependency; completing with no links is valid.
- AI generation and live browser behavior require separate integration
  verification with a configured provider and an authenticated event.
