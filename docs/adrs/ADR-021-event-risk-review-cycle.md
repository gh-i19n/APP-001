# ADR-021: Event risk review across Planning, Coordination, and Control

Status: Implemented; product acceptance pending review

## Context

Planning had a list of generated risks, Coordination showed a package-health overlay, and Control displayed a read-only copy of the planning snapshot. These were separate signals. The planner had no durable review queue, owner, follow-up date, or decision record for risks detected from delivery work and dependencies.

## Decision

- Keep `risk_items` as the event's risk register. Add candidate, treatment, monitoring, escalation, realization, acceptance, closure, and dismissal states, with a decision history and optimistic version checks.
- Scan current package health, reviewed package links, and Control Centre exceptions for explainable signals. A scan saves candidates only. The current graph remains the source of truth for dependency direction and dates; a planned active link alone is not a blocker.
- Offer AI suggestions as an explicit second pass using package, link, and control exception facts. Validate package IDs and enum values, limit results, and save only candidates. Model output never changes an approved plan, link, package status, or risk decision.
- Store a short, planner-editable headline separately from the full risk description. The explicit AI pass proposes outcome-first headlines for new suggestions and existing risks across any event; invalid or missing headlines stay pending review rather than being replaced with event-specific copy. Keep the full description and evidence available in the review details.
- The Lead Planner or Delivery Lead can manage event risks through `MANAGE_RISKS`. A named package owner with `MANAGE_ASSIGNED_DELIVERY` can update treatment for their own assigned risk. Residual risk acceptance requires `APPROVE_PLAN`.
- Show the same candidates and recorded risks during Coordination and Control. Before the Coordination baseline is approved, scan current signals and require each candidate to be reviewed, every open risk to have an owner, and every high-impact or critical-impact risk to have a treatment. Highlight package-associated risks on the Coordination graph and include escalated, realized, and overdue reviews in Control Centre exceptions.
- Use the existing four-level `Priority` vocabulary for likelihood and impact. The first release covers threats to delivery; opportunity management would need a separate product decision.

## Consequences and limits

Candidates are never counted as approved planning risks; unreviewed candidates block Coordination baseline approval. A dismissed deterministic signal stays dismissed until the evidence changes, at which point a new candidate is created. Planner edits and decisions survive plan regeneration. Dates identify possible finish-to-start conflicts, but the system does not claim calculated schedule slack. AI confidence describes the suggestion, not a calibrated probability. The planner remains accountable for scoring, treatment, escalation, and acceptance.
