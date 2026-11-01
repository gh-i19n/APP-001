# ADR-031: Reference-informed brief content and compatible schema evolution

## Status

Accepted for implementation on 1 November 2026 following the user's request to improve the generated brief using their reference documents and industry research. This is not release approval.

## Decision

- Version the content as `event-brief-v2`: 51 fields with specific guidance, exported in 12 business sections while retaining the four editor/planning chapters.
- Distil user reference structures into sanitized event patterns and use a versioned authoring policy at generation/refinement time. Do not copy fictional company facts, contacts, certifications, signatures or approvals into other briefs.
- Keep provider generation bounded and add initial field/coverage checks. Source-grounded hard facts and human-adopted suggestions retain their existing provenance distinction.
- Read valid v1 stored revisions as a v2 projection with additional fields unknown. Do not rewrite existing revisions or applied migrations. New saves use v2.
- Keep current author assertions during unrelated refinements. A changed accepted field requires the author to explicitly name that field in the refinement instruction; the proposal still needs application.
- Share section ordering across text and rendered exports. Reuse the existing section document renderers. Reader-facing provenance labels are superseded by [ADR-032](ADR-032-professional-brief-document-exports.md); canonical snapshots retain the disposition and origin.
- Preserve context with no dedicated corporate planning path in the source snapshot and the planner-review context, without inventing normalization fields or confirming chapters.

## Evidence and verification

See [the content-quality review](../engineering/brief-builder-content-quality-review-2026-11-01.md). Static checks and runtime limitations are recorded there. Live provider behavior and document layout remain subject to user verification.
