# ADR-014: Provider service sourcing and award authority

## Status

Accepted for implementation, 10 October 2026.

## Context

Provider services belong to delivery packages. The previous workflow offered an RFP for every service, let a service coordinator award a proposal, and locked contract and delivery transitions after the package plan was approved. Supplier invitations were emailed before their link was committed.

## Decision

- Each service records one sourcing route: RFP, direct booking, another arrangement, or undecided. Existing RFPs are backfilled as RFP. Other progressed services without an RFP are backfilled as another arrangement; undecided services require an explicit choice before starting supplier work.
- The approved package freezes its service and output definitions. Existing provider services and deliverables can continue through sourcing, agreement, delivery, review, and acceptance. Closed and cancelled packages remain read-only.
- An RFP owns supplier progress before award. The service lifecycle records the awarded provider and subsequent delivery, rather than duplicating each RFP step. A direct or other arrangement records a booking or signed agreement reference before moving to contracted.
- Package leads and assigned service coordinators may prepare an RFP and recommend a supplier. Only the event Lead Planner may approve the award and its commercial commitment. The RFP stores the approver and approval time.
- The invitation token and candidate state commit before email is sent. An unconfirmed email delivery is visible and can be retried. Earlier unexpired token hashes remain valid when retrying the same recipient because an SMTP failure can occur after delivery. Revocation or a recipient change invalidates those links.
- Service facts and commercial history stay visible if the procurement read fails. Cancelled services keep their sourcing and commercial history in a read-only view.

## Consequences

The sourcing route is a required decision for starting new supplier work, including services under any package. Existing pre-award services without an RFP remain undecided until a planner chooses their route. Changing a confirmed package baseline still requires its governance path. The supplier portal is unchanged except that a failed-delivery invitation link can still be used if the message reached its recipient.
