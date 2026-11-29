# ADR-027: One event services and supplier journey

## Status

Implemented for review following the user's instruction to proceed on 25 October 2026. This records an implementation decision, not release approval.

## Context

Coordination exposed Services and Vendors as separate destinations. Both listed package service needs and opened the same service workspace; Vendors included only RFP sourcing. The division hid direct bookings from the supplier worklist and forced users to infer where the next action belonged.

The source-based baseline is documented in `docs/engineering/services-sourcing-subsystem-review-2026-10-25.md`.

## Decision

- Keep Services as the event navigation entry, titled Services & suppliers. All active, Sourcing, Delivery and History share one service collection. Both RFP and direct booking are sourcing routes.
- Preserve service identity, package ownership, supplier records, RFPs, received proposals, agreement evidence and commercial ledger entries as separate domain records.
- Preserve the existing service detail URL. Redirect the old Vendors route into the Sourcing view so bookmarks and existing provider notifications remain usable.
- Store collection search and filters in the URL. Carry only allowlisted collection parameters into the service's return link. Return context cannot redirect to an arbitrary URL.
- Use one feature-owned status/action projection for collection and detail. Separate pending financial approval, agreement needed, delivery, awaiting acceptance, accepted and archived states. Retrieval failure is unavailable data, not proof that no RFP exists.
- Separate read navigation from each mutation capability. Preserve service-scoped sourcing, exact Lead Planner award authority, separate acceptance authority and the approved package lock/reopen flow.
- Review issue, invitation, recommendation, award and direct-booking actions in guided dialogs. A confirmed outcome receives a dismissible receipt; failure retains input. Issuing never sends supplier invitations automatically.
- Return-for-revision means returning the internal supplier recommendation. The RFP moves from RECOMMENDED to existing EVALUATION; its recommended proposal returns to UNDER_REVIEW. The Lead Planner must provide a reason. Received quote contents and issued scope remain unchanged. Recommending again clears current return feedback and requires approval again.
- Persist return reason, actor and time on the RFP through additive migration V178. Preserve the full reason in activity details and the recipients' notifications when a later recommendation clears the current feedback. These new response fields are optional in the frontend contract for deployment compatibility.
- Record recommendation/award handoffs through existing collaboration notifications and activity. Refresh procurement, commercial and budget projections on relevant collaboration signals and recommendation success. Refetch hot service data on mount/focus.
- Require active sourcing for supplier-account response writes as well as emailed-link writes. Readable supplier account history remains available; archived requests cannot accept quotes or declines.
- An issued RFP has no implemented amendment/reissue lifecycle. Protect the service name and brief from silent changes after issue, including after package reopening. Explain the restriction without directing the user to a nonexistent amendment action. Other allowed definition changes retain their existing validation and permissions.

## Consequences

The user follows one service from requirement through accepted delivery. Supplier discovery remains contextual; Budget, Documents, supplier accounts and package governance keep their responsibilities.

This change does not settle the future policy for revised supplier quotes, issued-scope amendments, reissuing requests or replacing existing commitments. Returning an internal recommendation must not be presented as any of those actions.

V178 is additive and was applied to the local development database during startup. Existing applied migrations were not edited. Runtime handoffs, notification delivery and commercial decisions still require role-based manual acceptance; no real invitations or awards were submitted during UI inspection.
