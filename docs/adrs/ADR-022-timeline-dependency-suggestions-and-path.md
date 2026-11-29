# ADR-022: Timeline dependency suggestions and accepted blocker path

## Status

Accepted

The mandatory coverage and cross-package service duration rules below are superseded by [ADR-034](ADR-034-evidence-backed-preparation-handoffs.md). Its evidence and scope rules govern new preparation handoffs.

## Context

The Timeline & Dependencies graph showed saved links but required a separate
setup action before the planner could see suggestions. The graph also omitted
accepted service blockers from its path summary, and the dependency editor
could not refresh suggestions after a completed review.

## Decision

- Once all active package plans are approved, prepare a saved suggestion draft
  for review. Suggestions remain provisional and never write dependency links
  until the planner selects and applies them.
- Show saved suggestions in the graph as dashed candidate links. Distinguish
  proposed blockers from coordination-only handoffs. The AI must classify each
  link explicitly as “must happen first” or “coordinates with” and explain its
  decision using the approved plan details.
- Review package handoffs separately from service handoffs. When an eligible
  package pair exists, require a grounded package-level suggestion even when
  it only coordinates work; a service link does not stand in for a package
  link. If the first response omits package coverage, run one focused AI review
  of package outcomes and scopes.
- Do not invent generic links to fill package or service categories. If the
  focused review still cannot identify a supported package handoff, fail the
  regeneration and preserve the saved draft and dependency links. Explain the
  missing package review and let the planner retry or add a link manually.
- Keep a distinct review action for suggestions and a manual setup action for
  planners who want to add links themselves.
- Calculate the displayed longest duration-weighted path from accepted active
  blocking package links and cross-package service links. Do not treat
  suggestions, satisfied links, waived links, or non-blocking handoffs as part
  of that path. Service links have no modeled lag, so this remains a planning
  signal rather than a calendar-aware critical path.
- Allow an event-wide dependency manager to regenerate a draft after setup is
  complete. Preserve all saved links; applying a new draft adds only the links
  selected during review. During regeneration, preserve selections for links
  whose kind and endpoints are still present in the new draft.

## Consequences

- The graph can show the proposed sequence before any links are accepted, while
  the status summary makes clear that proposed links are not yet part of the
  plan.
- The planner remains the decision-maker for whether a suggested relationship
  is a true prerequisite.
- Backend validation and authorization continue to govern generation and
  application; package-scoped assignment does not grant event-wide access.
