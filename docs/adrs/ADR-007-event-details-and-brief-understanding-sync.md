# ADR-007 — Sync Event details with the Brief Understanding

Date: 2026-09-28  
Status: Implemented in the working tree; runtime verification pending.

## Context

The edit form and Event update service blocked brief-derived fields once an Understanding existed. A revised brief or an accepted clarification could change the Understanding without updating Event details. Existing events could therefore show a missing timezone or budget even when the current Understanding contained one.

This decision supersedes the pending-replacement behavior for shared Event fields in ADR-005. The current Understanding is authoritative for those fields even while its chapters await review.

## Decision

1. The current structured Brief Understanding is the canonical copy of facts shared with Event details. Event name, host organisation, event dates, timezone, objective, venue, on-site planning count, budget total, and currency map to their matching Event fields.
2. Editing a shared Event detail updates the current Understanding in the same transaction. Only changed fields are submitted from the form and patched into the Understanding. Matching structured references to the old venue, host organisation, and on-site count are updated too. Affected planner-review chapters reopen, and a prior client-confirmed version remains as an immutable historical snapshot. Editing a locked concept remains prohibited.
3. Publishing an updated brief and accepting a clarification or review-note proposal project the current Understanding back into Event details. Event type remains a structural catalog choice derived at first ingest; lead planner and planning deadline remain operational Event fields without matching Understanding facts.
4. Migration V161 aligns valid scalar values on existing, unlocked draft/planning events to the current Understanding. It does not rewrite locked concepts or historical brief versions. Non-ISO event dates are handled by the application's date normalizer on subsequent Understanding updates rather than guessed in SQL.

## Consequences

- An Event detail edit can reopen Brief review. The client must approve the new snapshot before it becomes the next confirmed version.
- A brief upload can immediately change shared Event details while the new Understanding awaits review. Downstream planning work may need a fresh impact review when dates, attendance, or budget change.
- Narrative source excerpts, assumptions, and old confirmed snapshots remain evidence of what the source said; they are not rewritten as if the source itself changed.
