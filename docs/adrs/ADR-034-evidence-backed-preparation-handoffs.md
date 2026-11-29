# ADR-034: Evidence-backed preparation handoffs

## Status

Accepted for implementation following the dependency accuracy review and the user's instruction to proceed.

Supersedes ADR-022's mandatory package-link coverage and service-to-package duration projection. Retains ADR-010's ownership, direction, permissions and cycle checks, and ADR-017's explicit review workflow.

## Context

Package and service dates represent pre-event preparation and ready-by dates. Event coverage describes the phase supported by the prepared service. Broad outcomes can describe live or post-event execution; using them as preparation gates created incorrect ordering. A specific handoff also does not require its entire supplying package to finish before all receiving work can start.

## Decision

- Generate suggestions with event dates, the explicit `PRE_EVENT_PREPARATION` basis, coverage, readiness outputs, acceptance criteria and service completion checks.
- Return sparse or empty results without forced package/service coverage or keyword-based fallback links.
- Require both supplying and receiving evidence excerpts. For AI prerequisites those excerpts must occur in the corresponding readiness outputs or completion checks. Coordination links can also quote endpoint scope/brief. Text matching confirms evidence presence; human review still establishes causality.
- Represent `HANDOFF` separately from `PACKAGE_SEQUENCE`. A handoff names the enabling input and the particular preparation step needing it; other work can continue. A package sequence requires an explicit finish-to-start constraint and compatible non-overlapping dates. Service handoffs never become whole-package durations.
- Start every AI draft unselected. Preserve the immutable draft evidence server-side when applying selected links; clients cannot nominate AI provenance or the recorded reviewer.
- Persist immutable handoff details, evidence, rationale and authenticated reviewer/time in nullable JSONB columns introduced by V180. Existing links remain unchanged with null details and require scope review. Existing old-format drafts must be regenerated.
- Re-review uses version-checked, permission-checked endpoints. It preserves endpoints and records the old decision and new review in activity history. Revised satisfied gates become active again; waived links stay waived until explicitly restored.
- Preserve legacy API creation compatibility. Clients omitting details do not create implicitly reviewed constraints. The ordinary manual UI creates coordination links; prepared timing dependencies use the system-assisted review.
- Show unreviewed saved links with a review warning. Keep them visible without highlighting them as reviewed prerequisites or counting their durations in the package dependency path.
- Use only reviewed whole-package finish-to-start sequences with compatible dates for the approximate duration-weighted package path. Call it a dependency path; it is not a calendar-aware critical-path calculation.
- Package-level risk inference also uses only reviewed whole-package sequences. Package health alone cannot establish that a specific partial handoff is unavailable; individual gate readiness needs its own evidence.
- Preserve package/service ownership, tenant scope, graph locks and cycle validation. Generation and migration never rewrite historical dependency decisions.

## Planner experience correction

The planner reviews dependencies rather than authoring internal gate metadata. Eventorch prepares the required item, affected work and supporting excerpts from existing approved plans. Suggestions show a short explanation with evidence on demand. Keeping selected suggestions records the prepared details and reviewer together; no handoff form is required.

Checking dependencies also considers saved links without reviewed details. Supported suggestions update those same records after explicit selection, preserving identity and history. The stored draft captures each target's version, so a changed or removed dependency cannot be overwritten by an older suggestion. Unsupported links stay unchanged for the planner to keep or remove; the system never manufactures missing evidence.

The ordinary editor shows one status per link and no repeated migration warnings. A simple manual connection needs only its two endpoints and an optional note. It creates a coordination link, not an inferred timing constraint. AI outages keep existing work available and offer retry rather than requiring the planner to write system metadata.

For confirmed prerequisites, the supplying owner can mark the existing required item ready without describing it again. A note is optional; the audit record uses the known requirement when no extra context is supplied. Unconfirmed links do not expose readiness confirmation controls.

## Consequences

These rules apply to every corporate event using this workflow. They do not impose one industry-wide package order or guarantee that AI-derived causality is correct. Planners must review the stated readiness gate and source evidence.

No new infrastructure or library is introduced. V180 adds nullable evidence fields without rewriting existing data. Backend startup must apply the migration before the new entity mapping is served. Deployment rollback can use the previous application version while retaining the additive columns and saved history.

Live delivery and post-event task sequencing need their own dated activity context. This preparation view does not claim to model those execution dates.
