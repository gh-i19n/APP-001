# ADR-004: Big Idea review snapshot and delivery state

## Context

The Big Idea review used frozen content in its client link, but a later edit or a new invitation batch could leave an older link able to submit a decision. Invitation delivery was treated as one success or failure, even when only some recipients received email. The planner page also could not distinguish delivery failure from a client who had not responded.

## Decision

- Each review batch keeps a frozen Big Idea snapshot. A pending client decision is accepted only for the latest batch while that snapshot still matches the current, under-review direction. Decisions for the same plan are serialized with a plan row lock.
- Invitation tokens are saved before email dispatch. Each token records `PENDING`, `SENT`, or `FAILED` delivery independently; the existing rows are backfilled as `SENT`. The send response reports both successful and failed recipients. Undelivered recipients in the current unchanged batch can be retried with their existing token.
- Client portal tasks show only the latest Big Idea review batch. A replaced or edited pending review opens as read-only with an explanation instead of offering a decision.
- Editing or regenerating a direction under review returns it to a draft state. A fresh review request is required after changes.

## Consequences

The new `delivery_status` column is additive. Existing rows have no historical delivery telemetry, so `SENT` means their prior dispatch completed without a recorded per-recipient failure; it does not prove inbox receipt. An interrupted send can leave `PENDING`, which the planner can retry. Email providers can still accept a message without delivering it to an inbox; the UI reports send status rather than receipt.
