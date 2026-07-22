# Concept Approval with Multi-Recipient Sign-off

## Business Problem

A concept shouldn't move forward into real budget commitment on one person's say-so when the client side has multiple decision-makers — and if a concept needs to be reopened after approval, that decision needs a recorded reason, not a silent edit.

## Technical Complexity: High

`ApprovalRecipient` (added via migration `V108`, [ADR-015](../decisions/ADR-015-multi-recipient-approval.md)) lets a single `Approval` request unanimous sign-off from multiple recipients — any rejection fails fast, approval requires all recipients to agree. `ConceptInternalReview` (migration `V107`, later corrected for cascade behavior in `V109`) adds an internal reviewer gate before a concept ever reaches the client. `Event.conceptLockedAt` then enforces that the locked concept can't be silently edited — reopening requires an explicit, reasoned action, tracked in the domain model itself (`isConceptLocked()`).

## Engineering Concepts Demonstrated

- Multi-party approval workflows
- Unanimous-consent business rules
- Baseline/lock patterns for change control
- Fix-forward migration discipline

## Portfolio Value

**Medium-high.** A clean approval-workflow case study, and the `V107`→`V109` migration pair is a good concrete artifact for a "how we fix schema mistakes" discussion — see [`../engineering-stories.md`](../engineering-stories.md).
