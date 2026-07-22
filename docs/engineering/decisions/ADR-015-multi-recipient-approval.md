# ADR-015: Multi-recipient `Approval` settlement rule

- **Date**: 2026-07-19
- **Status**: Accepted — current

## Context

A comparison against industry-standard concept-approval flows flagged that `Approval` only supported one named client recipient, while real client-side sign-off sometimes needs more than one decision-maker (e.g. business owner + procurement). `Approval.recipientContactId/name/email` were used throughout `ApprovalResponse`, `ClientPortalService`, and the frontend as a single value.

## Options considered

1. Cap at exactly two named approvers as new fixed columns — simplest schema, but arbitrary and still special-cased for exactly two.
2. Replace the singular recipient fields entirely with a child collection — most "correct," but a bigger, riskier migration touching every existing read path.
3. Add an `approval_recipients` child table seeded with one row per existing approval, keep the existing singular columns as "the primary recipient" for the unchanged create/DRAFT flow, and make `approval_recipients` the sole source of truth for decisions. **Accepted.**

## Decision

`Approval.recipientContactId/name/email` stay exactly as they are — the create/DRAFT flow is unchanged. `ApprovalRecipient` (new entity, `approval_recipients` table, migration `V108`) becomes the authoritative record of who must decide and what they decided; `send()` seeds one row per recipient (primary plus any added).

**Settlement rule**: a `REJECTED`/`CHANGES_REQUESTED` decision from *any one* recipient settles the whole `Approval` immediately (fail-fast). An `APPROVED` decision only settles the whole `Approval` once *every* recipient row is `APPROVED` — partial approvals stay `SENT` and fire a lighter "partial approval recorded" notification instead of the settlement-only `ApprovalDecidedEvent`.

## Consequences

- A single-recipient approval (the overwhelming majority, at the time of the decision) behaves byte-identical to before — one recipient row trivially satisfies "every recipient approved."
- Multi-party sign-off becomes available to every `ApprovalSubjectType` for free (the rule is generic on the aggregate), though only the Concept gate's UI (`client-approval-gate.tsx`) was updated at the time to expose adding recipients.
- `ClientPortalService.listByRecipientContact` had to move from a direct `recipientContactId` match to a join through `approval_recipients`, so a co-recipient (not the primary) still sees the approval in their own portal.

## Related

- Migration `V108` — adds `approval_recipients`.
- Migration `V109` — an unrelated, later fix-forward migration (cascade-delete correction on a different table, `concept_internal_reviews`) landed in the same feature arc. See [`engineering-stories.md`](../engineering-stories.md) for that story.

---
*Source: `.ai/memory/decisions.md`.*
