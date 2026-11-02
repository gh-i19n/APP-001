# ADR-030: Public brief authoring and structured event handoff

## Status

Implemented on 31 October 2026 following the user's instruction to proceed. This records an implementation decision, not production release approval.

The direct structured handoff mechanism is superseded by [ADR-033](ADR-033-unified-brief-understanding-intake.md) on 1 November 2026. Generated documents now use the complete upload/analysis engine.

## Context

Eventorch previously required an authenticated planner to bring an existing brief into an event. Authors also need a way to describe an event, draft a standard brief, resolve unknown details, and export it before they have a planner account. The authoring scope includes social events; the existing planning product supports corporate events.

## Decision

- Add `/brief-builder` outside the planner authentication boundary. Keep public drafts in the separate `briefauthoring` module, without tenant records, bookings, approvals, or event side effects.
- Use a private browser capability held in an HttpOnly, same-origin BFF cookie. Persist only its SHA-256 hash. Draft URLs are identifiers, not access grants. Guest drafts expire after seven days and are not recoverable on another browser without their capability.
- Use the versioned `event-brief-v1` document: four chapters, 35 fields, explicit dispositions and origins. Human assertions, AI suggestions, adopted suggestions, unknowns, and inapplicable sections remain distinguishable. AI output never establishes client approval or commercial authority.
- Persist immutable revisions and durable, bounded generation attempts. Refinements are proposals; applying one creates a revision. Stale writes fail, cancellation blocks late publication, retries use request keys, and a manual template remains available without a provider.
- Use a separate event-neutral authoring prompt through configured provider credentials. Preserve the existing corporate brief analysis policy. Bound inputs, provider output, request duration, concurrent calls, daily usage, draft creation, exports, and revision count.
- Reuse shared UI compositions, with a product-neutral `PromptComposer` for multiline prompt entry. Keep eligibility, document editing, and workspace decisions in the feature.
- Require authentication, a planner organization, and existing event creation permission at handoff. The server decides corporate eligibility from author-supplied/adopted content, conservatively refusing ambiguous or social briefs.
- Create the event, source-document record, durable intake attempt, and conversion binding in one database transaction. The generated text is downloadable and its canonical snapshot is retained. Replays resolve the same event for the authorized actor and organization.
- Original handoff decision (superseded by ADR-033): map accepted structured fields directly into the existing fact compiler and publication path without provider extraction. The current flow submits the saved exported DOCX to ordinary file reading, extraction/classification/normalization, compilation and publication. Source snapshots remain audit evidence; normal planner chapter confirmation and client review still apply.
- Reuse the existing PDF and DOCX section renderers through one export service; do not introduce competing document renderers.

## Consequences

The content standard evolves to `event-brief-v2` in [ADR-031](ADR-031-reference-informed-brief-authoring.md), preserving the original stored v1 revisions through a compatible read projection. The public authoring and planning authority boundaries in this decision remain applicable.

Public authoring works without a planner account. Authentication is deferred until the explicit event creation action, and the selected revision survives login or registration. Workspace membership does not silently change a supplier or client user's global profile type.

Public guest content has a deliberately short retention period. Converted tenant source evidence survives guest cleanup; the guest copy is shortened to at most one day. Quota counters survive deletion, preventing delete-and-recreate quota bypass. Clearing the cookie loses guest access; an export is the portable copy.

Eligibility is a conservative local policy, not a claim that every corporate event phrase is recognized. Ambiguous authors can clarify the event kind and purpose or export their brief. Public production capacity and provider spending limits need explicit operational configuration; local verification is documented separately.

## Evidence

See [the subsystem review](../engineering/public-brief-builder-subsystem-review-2026-10-31.md) and [implementation record](../engineering/public-brief-builder-implementation-2026-10-31.md).
