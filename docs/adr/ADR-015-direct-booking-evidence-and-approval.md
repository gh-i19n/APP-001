# ADR-015: Direct booking evidence and approval

## Status

Accepted for implementation, 11 October 2026.

## Context

The direct booking route previously accepted a reference string and immediately
moved a provider service to Contracted. It did not retain the offer or booking
document, record the provider and proposed amount, or ask the Lead Planner to
approve the financial commitment. A reference without its source document
could not be checked later during delivery or financial review.

## Decision

- A Package Lead or assigned service coordinator submits the provider name,
  proposed amount and PDF offer on the service. The service retains a link to
  the stored event document and waits for the Lead Planner's decision.
- Only the event Lead Planner approves or returns the proposal. Approval
  records the quote and commitment in the package commercial ledger.
  Rejection requires a reason and permits a revised submission.
- After approval, the coordinator records the booking or signed agreement
  reference together with a PDF confirmation. Only then does the service
  become Contracted and eligible for delivery.
- The offer and agreement are stored in the event document repository and
  linked to the service. Existing contracted direct bookings remain readable;
  when they have no attached agreement, the service says so explicitly.
- The RFP route and other-arrangement route retain their existing rules.
  Direct bookings can no longer use the reference-only confirmation endpoint.

## Consequences

This adds two document references and a direct-booking approval state to the
service record. Offer and agreement uploads are restricted to PDFs of at most
20 MB. Approval and document storage are transactional with the service
transition; failures leave the preceding state available for retry.
