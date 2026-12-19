# Architecture decision records

An architecture decision record (ADR) captures one significant decision: the
problem, the options considered, what was chosen and what follows from it.
Write one when a decision is hard to reverse, affects more than one module,
adds a dependency or vendor, or touches personal data.

- File names are `ADR-NNN-short-title.md`, numbered in order. Take the next
  unused number (gaps are numbers reserved or abandoned on other branches).
- New records use the [MADR 4.0](https://adr.github.io/madr/) sections in
  [`template.md`](template.md). Write them with `$write-adr`.
- A record is accepted when its pull request merges. Never rewrite an
  accepted record; supersede it with a new one and link both ways.

| Record                                                                                                                     | Status         |
| -------------------------------------------------------------------------------------------------------------------------- | -------------- |
| [ADR-001 Adopt a flat, token-owned shadcn design system](ADR-001-flat-shadcn-design-system.md)                             | Accepted       |
| [ADR-002 Registered supplier identity and request inbox](ADR-002-registered-supplier-identity-and-inbox.md)                | See record     |
| [ADR-003 Access-scoped event catalog snapshot and actions](ADR-003-access-scoped-event-catalog-snapshot.md)                | See record     |
| [ADR-004 Big Idea review snapshot and delivery state](ADR-004-big-idea-review-snapshot-and-delivery.md)                    | See record     |
| [ADR-005 Durable brief intake and guarded publication](ADR-005-durable-brief-intake.md)                                    | See record     |
| [ADR-006 Explicit Brief review and trustworthy event timezones](ADR-006-brief-review-and-event-timezone.md)                | See record     |
| [ADR-007 Sync Event details with the Brief Understanding](ADR-007-event-details-and-brief-understanding-sync.md)           | See record     |
| [ADR-008 Separate organization onboarding from event assignment](ADR-008-organization-membership-onboarding.md)            | See record     |
| [ADR-009 Provider service acceptance routes](ADR-009-provider-service-acceptance-routes.md)                                | Accepted       |
| [ADR-010 Coordination dependency directions and scope](ADR-010-coordination-dependency-directions-and-scope.md)            | Accepted       |
| [ADR-011 Define service deliverables in provider-service forms](ADR-011-service-deliverables-in-provider-service-forms.md) | Proposed       |
| [ADR-012 Keep package template outputs at their proper scope](ADR-012-package-template-deliverable-links.md)               | Proposed       |
| [ADR-013 Separate planning readiness from delivery blocks](ADR-013-separate-planning-readiness-from-delivery-blocks.md)    | Accepted       |
| [ADR-014 Provider service sourcing and award authority](ADR-014-package-provider-service-sourcing-and-award.md)            | Accepted       |
| [ADR-015 Direct booking evidence and approval](ADR-015-direct-booking-evidence-and-approval.md)                            | Accepted       |
| [ADR-016 Event roles and scoped authority](ADR-016-event-roles-and-scoped-authority.md)                                    | Implementation |
| [ADR-017 Reviewed Coordination dependency setup](ADR-017-reviewed-coordination-dependency-setup.md)                        | Accepted       |
| [ADR-018 Coordination suggestion coverage and AI fallback](ADR-018-coordination-suggestion-coverage.md)                    | Accepted       |
| [ADR-021 Event risk review across Planning, Coordination, and Control](ADR-021-event-risk-review-cycle.md)                 | See record     |
| [ADR-022 Timeline dependency suggestions and accepted blocker path](ADR-022-timeline-dependency-suggestions-and-path.md)   | Accepted       |
| [ADR-023 Single dependency editor](ADR-023-single-dependency-editor.md)                                                    | Accepted       |
| [ADR-024 Risk suggestions after dependency preparation](ADR-024-risk-suggestions-after-dependency-preparation.md)          | See record     |
| [ADR-025 Derive package condition and require provider commitments](ADR-025-package-condition-and-provider-readiness.md)   | Proposed       |
| [ADR-026 Lock approved package plans before event handover](ADR-026-package-approval-lock-and-event-handover.md)           | Proposed       |
| [ADR-027 One event services and supplier journey](ADR-027-unified-services-and-supplier-journey.md)                        | Implemented    |
| [ADR-028 Shared UI composition boundary](ADR-028-shared-ui-composition-boundary.md)                                        | Accepted       |
| [ADR-029 Consolidate shared table and notice compositions](ADR-029-consolidate-shared-table-and-notice-compositions.md)    | Accepted       |
| [ADR-030 Public brief authoring and structured event handoff](ADR-030-public-brief-authoring-and-structured-handoff.md)    | Implemented    |
| [ADR-031 Reference-informed brief content and compatible schema evolution](ADR-031-reference-informed-brief-authoring.md)  | Accepted       |
| [ADR-032 Professional brief exports and internal provenance](ADR-032-professional-brief-document-exports.md)               | Implemented    |
| [ADR-033 One document intake engine for Brief Understanding](ADR-033-unified-brief-understanding-intake.md)                | Implemented    |
| [ADR-034 Evidence-backed preparation handoffs](ADR-034-evidence-backed-preparation-handoffs.md)                            | Accepted       |
| [ADR-037 Grounded dependency proposals and explicit review outcomes](ADR-037-grounded-dependency-review-results.md)        | Implemented    |
| [ADR-038 Adopt the AI-native delivery lifecycle and retire ai-sdlc gates](ADR-038-adopt-ai-native-delivery-lifecycle.md)   | Proposed       |
| [ADR-039 Generic AI SDLC tool adapters](ADR-039-generic-ai-sdlc-tool-adapters.md)                                          | Superseded     |
| [ADR-040 Codex-native AI SDLC](ADR-040-codex-native-ai-sdlc.md)                                                            | Proposed       |
