# Subsystem Review: Coordination dependency accuracy

## 1. Executive Summary

Timeline & Dependencies stores directed package/service handoffs and can prepare AI suggestions for planner review. Its generation, application and graph projection are implemented, but the current inputs and relationship model allow live delivery order to be presented as a prerequisite between pre-event preparation plans.

Read-only inspection of event `6873d173-2959-40ac-8c90-a5fc0bdfce93` found six active package links and four active service links. Five package links and three service links are marked blocking. Every package readiness window ends on 12 March 2027, before the event starts on 16 March. Several saved reasons instead describe live recording, the awards moment, or completed event operations. These reasons do not establish the claimed ordering between the actual preparation outputs.

The clearest example is `Plenary production and broadcast → Post-event content and commitments`: the reason requires captured recordings before editing the highlights film. However, the successor's seeded readiness output is **Post-event content brief and approval plan**, with permissions, review deadlines, approval contacts and handoff agreed before the event. That preparation can precede the recording. A real dependency on recorded media belongs to the later editing activity, whose dates are not represented by this package readiness bar.

This is a modeling and evidence problem. AI generation needs the actual readiness outputs, and accepted prerequisites need an explicit enabling condition and the particular work that waits. Existing links must receive planner review rather than automatic replacement. No application behavior or saved links were changed by this review.

## 2. Scope

Included: approved-package dependency suggestions, selection/application, saved handoffs, timeline grouping, and path interpretation for the reported event.

Excluded: rewriting the event brief, package approval, supplier commitments, event delivery acceptance, automatic repair of existing saved decisions, and changes to the seed-script work already in progress.

Related subsystems: package readiness outputs, service engagements, permissions, Coordination approval and the AI provider adapter.

Evidence:

- **E1:** `CoordinationDependencyWorkflowService.generate`, `validateSuggestions`, `retryPackageCoverage`, `applySuggestions`.
- **E2:** `CoordinationDependencyAiPrompt.SYSTEM` and `CorporateEventAIPort.DependencyPackageCandidate` / `DependencyServiceCandidate`.
- **E3:** `dependency-setup-flow.tsx`, especially `displayPreparedLinks`, `renderSuggestion`, `applySelectedSuggestions` and managed-link actions.
- **E4:** `package-planning-model.ts`, `buildPackagePlanningModel`; `package-planning-node.tsx`.
- **E5:** `CoordinationDependencyController`, `DeliveryPackageCommandService`, `PackageDependency`, `ServiceDependency`.
- **E6:** ADR-010, ADR-017 and ADR-022.
- **E7:** Read-only queries of the event's `delivery_packages`, `package_deliverables`, `package_dependencies`, `service_dependencies` and `coordination_plans`. Setup is `COMPLETED`; no suggestion draft remains.

## 3. Current Behavioral Model

### Purpose

Represent planned prerequisites and coordination handoffs, and make them visible across package/service ownership. The current graph also presents a duration-weighted dependency path.

### Actors

An event-wide dependency manager generates, edits, selects, applies or waives links. Package-scoped managers have narrower service-handoff permissions. The AI provider proposes relationships; it cannot directly write saved links. The frontend projects saved and suggested links into the graph. [E1, E3, E5]

### Entry

The event's `/coordination/timeline` page, dependency setup/review actions, and `/api/v1/events/{eventId}/coordination/dependency-suggestions` generation/read/apply endpoints. Generation requires approved active packages and `MANAGE_DEPENDENCIES`. Manual handoffs use the package/service commands. [E1, E3, E5]

### Journey

Approve packages → generate a draft from names, outcomes, scopes and target dates → review candidate package/service links → edit blocking flags/reasons → apply selected links → view graph. Saved links remain when a new draft is generated. Existing links can be waived/restored. [E1, E3, E6]

### Actions

Generate stores an unconfirmed draft and checks input versions. Apply creates selected package/service dependencies in a transaction. Package suggestions are saved with `FS` and zero lag. The review initially selects every candidate except those with `LOW` confidence. Waive/restore changes saved-link status. Successful application updates setup and graph state; no event-stage completion is implied. [E1, E3]

### States

Setup uses `DEFERRED`, `IN_PROGRESS`, `AI_REVIEW` and `COMPLETED`. Saved links use `ACTIVE`, `SATISFIED`, `WAIVED` and a `blocking` flag. Suggestions have `HIGH`, `MEDIUM` or `LOW` confidence. UI states include generation/loading, review, editing, applying, success, error and insufficient permission. [E1, E3, E5]

### Transitions

Approved scope → generation → `AI_REVIEW`; explicit apply → saved links and `COMPLETED`; manual setup → `IN_PROGRESS` → `COMPLETED`. Changed package/service versions reject stale drafts. A cycle, duplicate or invalid endpoint prevents application. Existing accepted links are excluded from new suggestions. [E1, E5]

### Feedback

The UI distinguishes AI suggestions, coordination-only links and prerequisites, with editable rationale and handoff notes. However, confidence-based preselection and broad “Must happen first” endpoint labels give an unreviewed inference considerable authority. Phase lanes describe event coverage, while the displayed package dates describe preparation. The node label says “critical path” although the implementation explicitly describes its result as a planning signal. [E2–E4]

### Rules

Generation includes no deliverable acceptance criteria, concrete readiness-output identifiers, service coverage phase or event dates in its dependency candidates. Its prompt treats an inability to begin, commit, or deliver an outcome as grounds for `MUST_HAPPEN_FIRST`, although these are different dependency endpoints. A package-pair eligibility check can force a second package review and ultimately reject a valid empty package result. Server validation checks shape, endpoints, rationale presence, duplicates and cycles, but cannot substantiate the claimed business gate. [E1, E2]

### Permissions

Generation/application are restricted to event-wide dependency managers. The existing command layer governs manual package and service links, tenant/event ownership and cross-package scope. None of these permission checks establishes the factual correctness of a link. [E5, E6]

### Failure Paths

Provider failure returns an editable/manual recovery route. Malformed or cyclic suggestions are filtered/rejected; stale versions reject application. An unsupported causal statement can still pass when its IDs, rationale and graph shape are valid. Saved dependencies retain the handoff reason but not the original AI draft's complete evidence or editing history in those dependency records; individual AI authorship is therefore **unclear from current implementation evidence** after the draft is cleared. [E1–E3, E7]

### Exit

Review can apply selected links, proceed manually, defer, or navigate away. Saved setup and links persist. Existing wrong links can be waived by an authorized manager; regeneration alone does not correct them. [E1, E3]

## 4. State Transition Map

| Current state | Trigger | Current result | Corrected result |
| --- | --- | --- | --- |
| Approved readiness plans | Generate | Broad package/service prose and dates sent to AI | Send preparation basis, event dates, coverage and actual readiness outputs |
| Provider proposes a prerequisite | Validate | IDs, text and graph shape checked | Require supported enabling output, waiting activity and appropriate temporal scope |
| No supported package gate | Provider returns none | Coverage retry may end in failure | Accept an empty package result; retain useful service/coordination links |
| Draft opens | Review | Medium/high confidence candidates selected | Start unselected; confidence is explanatory metadata |
| Selected package candidate | Apply | Always `FS`, zero lag | Use an explicitly reviewed relation at a supported granularity |
| Accepted link conflicts with preparation scope | Re-review | Existing pair excluded from generation | Present an explicit repair decision preserving old records/history |
| Saved graph shown | Projection | Service handoffs contribute whole-package durations | Keep handoff scope visible; qualify path metric accurately |

## 5. Workflow Map

**CURRENT BEHAVIOR:** approved package summaries → inferred relationship → confidence-based preselection → planner apply → whole-package `FS` edge → duration-weighted graph path.

**CORRECTED BEHAVIOR:** actual readiness output + supported receiving activity → classify preparation/delivery scope → propose a specific handoff or coordination link → explicit planner selection → validate and save reviewed relation → display scope and rationale → separately review any historical conflict.

Examples of the corrected reasoning, subject to the actual plan and planner confirmation:

- Agreed venue access/layout → the AV installation or rehearsal activity needing that access; other production preparation can continue.
- Approved run-of-show/cues → the corresponding rehearsal or technical cue configuration; the whole programme and whole production package need not run sequentially.
- Registration cutoff numbers → final catering quantities; earlier venue and catering procurement can proceed on agreed estimates.
- Captured recordings → post-event editing; the recording brief, consent process and editing approval plan can be prepared in advance.

These examples are not automatic rules or confirmed links for this event. Cvent's [event timeline guidance](https://www.cvent.com/en/blog/events/event-timeline) separates early supplier/venue planning, later quantities and cue sheets, and live event work. Microsoft's [task scheduling guidance](https://support.microsoft.com/en-us/project/how-project-schedules-tasks-behind-the-scenes) distinguishes task relationships and scheduling constraints. Applying those distinctions to Eventorch is a design recommendation; neither source prescribes this event's dependency graph.

## 6. Gap Analysis

| ID | Category | Problem | Evidence | Impact |
| --- | --- | --- | --- | --- |
| G1 | Contradictory | Live execution reasons constrain pre-event readiness packages. | E7: media must be captured, while the linked output is the pre-event content brief/approval plan. | False preparation sequence and path emphasis. |
| G2 | Missing | AI receives no actual readiness outputs or explicit preparation/coverage distinction. | E1–E2: candidate construction and records. | Names and broad scopes substitute for the work actually waiting. |
| G3 | Leaky | A partial handoff becomes a whole-package `FS` relation; cross-package service edges also contribute package durations. | E1 `applySuggestions`; E4. | Parallel work appears sequential; weighted path can overstate the constraint. |
| G4 | Fragile | A graph-eligible package pair creates a coverage requirement. | E1 `hasEligiblePackagePair`, `retryPackageCoverage`. | Structurally possible links are treated as requiring a business relationship. |
| G5 | Unsafe | AI confidence drives initial acceptance selections. | E3 `confidence !== "LOW"`. | The planner can apply multiple assumptions without deliberate per-link inclusion. |
| G6 | Ambiguous | “Critical path” is stronger than the implemented duration-weighted planning signal. | E4 comment versus rendered node text. | Users may infer a validated calendar-aware schedule. |
| G7 | Missing | Saved link evidence does not retain the complete reviewed source/rationale and draft provenance. | E1 applies selected reason then clears draft; E5 entity fields. | Later reviewers cannot reliably distinguish original suggestions, edits and supporting facts. |

## 7. Corrected Behavioral Model

### Purpose

Represent defensible enabling handoffs between specific preparation or delivery work, while preserving parallel work and planner authority.

### Actors

The provider proposes; the manager verifies scope and accepts each link. Package/service owners supply actual outputs and receiving needs. The server validates evidence references, graph rules and authority; it does not equate model confidence with approval.

### Entry

Keep current timeline and guarded endpoints. Supply readiness outputs and activity context before generation. Existing accepted links enter an explicit review/correction journey.

### Journey

Choose preparation or execution scope → inspect concrete work → generate sparse suggestions → review what is needed, by which work and when → explicitly select → save → show the handoff at its own scope. No supported links is a valid completed review.

### Actions

Generate/read/apply/manual-entry/waive/restore remain available. Review must be able to retain, waive, replace or reclassify an old relationship deliberately, with version checks and history. Apply never silently rewrites unrelated links.

### States

Keep existing setup/link states where adequate. Preserve suggestion versus accepted status; distinguish missing evidence from confirmed prerequisites. Do not invent an “approved” state from AI confidence.

### Transitions

Only explicit selections become accepted links. A partial gate stays a specific handoff instead of advancing a whole-package `FS` sequence. Unsupported or stale evidence returns to review. Corrections preserve the old link as history.

### Feedback

Show the supplying output, receiving work, timing basis, evidence and consequence. Explain which work can continue in parallel. Phase grouping must say whether it shows event coverage or preparation timing. Use “dependency path” for an approximate path metric until genuine schedule analysis is implemented.

### Rules

Do not infer a prerequisite from names, matching phases, date order or a generic industry checklist. Require a concrete supplied enabling condition. Distinguish start, finish, approval, installation, rehearsal and live delivery. Do not force package/service coverage. Keep unconfirmed facts provisional.

### Permissions

Retain event-wide management, tenant/event ownership and package-scoped handoff restrictions. Evidence and source references must belong to the same authorized event. Planner confirmation remains explicit.

### Failure Paths

Malformed references or unknown causal scope cannot produce an accepted blocker. Provider failure leaves saved links intact. Concurrent edits cause conflict/review. A valid empty result completes without fabricated links. Historical ambiguity is visible and repairable, rather than silently reassigned.

### Exit

Accepted, explicitly skipped or deferred review persists. Completed setup with zero new links is valid. Existing graphs remain unchanged until an authorized corrective action succeeds.

## 8. Permission Matrix

| Capability | Actor | Allowed | Conditions |
| --- | --- | --- | --- |
| Read timeline | Event viewer | Yes | Existing event-view permission |
| Generate/apply event-wide suggestions | Dependency manager | Yes | `MANAGE_DEPENDENCIES`, approved scope and current versions |
| Manage scoped service handoff | Package-scoped manager | Limited | Existing endpoint ownership/scope rules |
| Automatically accept AI blockers | Provider | No | Human confirmation is required |
| Rewrite saved links during generation | Provider/system | No | Explicit, authorized correction required |

## 9. Failure Matrix

| Failure | Resulting State | User Feedback | Recovery |
| --- | --- | --- | --- |
| No supported prerequisite | Valid empty/sparse draft | Explain that parallel work has no established gate | Complete review or add a substantiated manual handoff |
| Preparation/execution mismatch | Unaccepted candidate | Explain the mismatched output and waiting activity | Re-scope or omit the candidate |
| Source/output changed | Stale review | Explain which scope changed | Regenerate/review |
| Provider unavailable | Existing graph preserved | Existing manual/retry feedback | Retry or enter supported handoffs |
| Cycle/duplicate/foreign endpoint | Rejected transaction | Stable validation/conflict feedback | Correct endpoints/relation |
| Historical unsupported saved link | Record retained pending decision | Show reason, timing and review action | Explicit waive/replace/reclassify |
| Permission revoked | No mutation | Forbidden feedback | Authorized manager continues |

## 10. Implementation Plan

1. **Behavioral correctness:** address G1/G3 by defining readiness versus execution and a specific enabling output/receiving activity before altering graph generation. Affects dependency workflow and domain contract. Depends on package output ownership. Risk: treating partial handoffs as whole-package sequencing again.
2. **State model:** preserve accepted decisions and unconfirmed drafts; add an explicit historical repair path. Affects workflow persistence and editor. Depends on step 1. Risk: silent rewriting of planner decisions or lost audit history.
3. **Business rules:** remove mandatory package-link coverage; require substantiated causal scope and allow empty results. Affects prompt and candidate validation. Depends on richer context. Risk: superficial quotation matching can verify text existence without proving causality; retain human review.
4. **Permissions:** retain existing management boundaries and same-event evidence validation. Affects controller/command boundaries if new references are added. Depends on chosen output/activity reference design. Risk: foreign-event evidence or widened package authority.
5. **API/backend:** supply readiness outputs/acceptance criteria, event dates and coverage; retain structured evidence; stop forcing every applied package suggestion to an implicit `FS` relation. Affects AI port/prompt, workflow, DTOs and potentially persistence. Depends on steps 1–4. Risk: public contract and historical draft compatibility; a durable schema change needs a new migration.
6. **UI:** begin with no AI candidates selected; put enabling condition and affected work next to each decision; expose preparation versus coverage and scoped link correction. Affects dependency setup and graph. Depends on step 5. Risk: changing labels alone would leave incorrect semantics intact.
7. **Feedback/errors:** name approximate path analysis accurately and explain valid empty results, stale scope and historical conflicts. Affects graph status/node copy and workflow errors. Depends on defined analysis limits. Risk: conveying schedule certainty that has not been calculated.
8. **Cleanup/refactoring:** supersede the incompatible coverage rule in ADR-022; align ADR-010/017 and remove obsolete heuristic paths only after reference inspection. Depends on implementation. Preserve the independent seed-script approval changes. Risk: changing documented behavior without delivering its replacement.

## 11. Original Review Verification Boundary

No automated tests, manual tests, or browser validation were performed because the developer will test manually. Runtime application behavior remains unverified by this review. The user-provided screenshot is page evidence, not an independent browser verification.

Evidence consists of repository/contract/ADR inspection, public primary-source research and read-only queries of persisted event records. No API generation/application calls, database writes, provider calls, dependency corrections or deployments were performed. No tests or test plan were generated. Only this review document was added; the pending seed-script changes were preserved.

At review completion implementation had not started. The user subsequently authorized implementation; the delivery record is in section 13.

## 12. Open Questions

The specific handoffs required by each event still need planner confirmation. ADR-034 resolves the representation decision: immutable reviewed evidence distinguishes a specific preparation handoff from a whole-package sequence. No universal ordering is substituted for event-specific facts.

## 13. Implementation Record — 2026-11-02

The user authorized the general correction after confirming it should apply across corporate events. The implementation uses each event's plans and readiness outputs; it contains no Northwind-specific sequencing rules.

### Delivered behavior

- Suggestions receive event dates, preparation timing, event coverage, actual readiness outputs and acceptance criteria, and service completion checks.
- The server requires evidence excerpts from both endpoints and a named enabling input and receiving preparation step. Blocking suggestions must quote readiness evidence. Excerpt matching establishes source presence, not causality; the planner remains responsible for confirming the dependency.
- Mandatory link coverage, title-based heuristics and confidence-based initial selection are removed. Sparse and empty results are valid, and every suggestion begins unselected.
- `HANDOFF` records a specific gate within parallel preparation. `PACKAGE_SEQUENCE` records a reviewed whole-package finish-to-start constraint with compatible dates. Service handoffs do not inherit whole-package durations.
- Current manual entry requires a named input and affected work. Legacy creation contracts remain compatible and produce visibly unreviewed links when no handoff details are supplied.
- Version-checked review endpoints preserve endpoints and record the previous decision and revised handoff in activity history. Authority remains event-wide for package links and scoped under existing rules for service links. Revised satisfied gates return to active; waived links remain waived until explicitly restored.
- Existing saved links remain unchanged. The graph warns that links without reviewed scope need review, and excludes them from the weighted package dependency path. Graph layout depth remains separate from scheduling authority so saved links remain readable.
- The former critical-path wording is now dependency path. Only reviewed whole-package sequences with compatible dates and lag affect its approximate duration-weighted calculation. Package-level risk inference also excludes partial and unreviewed gates rather than infer their readiness from unrelated package health.
- Saved suggestion drafts include output versions. Changed outputs and old-format drafts require regeneration; the UI exposes that recovery without altering saved links.
- V180 adds nullable JSONB handoff evidence to package and service dependency records. ADR-034 supersedes the conflicting parts of ADR-017/022. The independent pending seed-script changes were preserved.

### Evidence gathered

| Check | Outcome and boundary |
| --- | --- |
| Backend Gradle `classes` | Passed main-source compilation and resource processing. No tests were invoked. |
| Focused ESLint and Prettier | Passed for changed planner production files, including both new shared-composition consumers. |
| API package lint and typecheck | Passed. |
| Planner typecheck | Still fails in pre-existing collaboration test exports/callbacks, a delivery-package dialog status comparison, and planning-model test fixtures. No changed production-file diagnostics remain. No tests were executed. |
| Whitespace diff review | `git diff --check` passed. |
| Backend startup | Restored the existing local Eventorch backend on port 8080. Startup validated 180 Flyway migrations; read-only schema inspection confirmed V180 and both JSONB columns. |
| Browser inspection | The existing timeline rendered 10 packages, six package links and four service links, the scope-review notice, and zero packages in the reviewed dependency path. Fit View displayed all nodes and retained links. The captured browser error/warning log was empty. Screenshot: `/tmp/eventorch-reviewed-dependency-workspace.jpg`. |

No new provider generation, link application, review-save, waive/restore or concurrency/permission mutation journey was exercised. Non-null handoff persistence is compiled and wired but has not been verified through a live save/read round trip. No existing dependency decisions were modified, no tests were added or run, and no deployment or commit was made. The local startup applied only the additive schema migration.

### Remaining limits

The workflow improves evidence and review discipline; it cannot guarantee that AI causality is correct. Live-event and post-event execution sequencing need their own dated activity context. The dependency path remains a planning signal, not a calendar-aware critical-path calculation. Existing links must be explicitly retained/reclassified or waived by an authorized planner before they can count as reviewed constraints.

## 14. Planner effort correction and live verification

User feedback rejected the manual handoff forms and repeated scope-review warnings. This section supersedes section 13's manual-entry experience and its earlier validation limits. ADR-034 records the revised decision.

### Delivered experience

- Eventorch prepares dependency details from approved outputs and service checks. The planner selects suggestions to keep, with supporting evidence disclosed on demand. There are no required handoff fields or per-suggestion editing forms.
- Saved unconfirmed links participate in the same automated review. Accepting a prepared explanation updates the original record and preserves its identity and history. The stored draft carries the existing record's version, and stale or removed targets cannot be overwritten.
- The saved-link editor has one status per item and a single system-check action. Repeated migration notices and manual review panels are removed. Manual connections require only their two endpoints, with an optional note, and create coordination links without asserting a timing constraint.
- Confirmed requirements can be marked ready without retyping the requirement. Notes remain optional. Unconfirmed links do not show fulfillment controls. Package-scoped editors do not request event-wide AI drafts.
- Cancellation preserves prepared suggestions. Regenerating after a save conflict clears the earlier error, resets selection and uses the latest records. Existing approvals, permissions, tenant boundaries and sequence validation remain enforced.
- An existing production-type error in the adjacent package status notice was corrected: its alert role compares health with `BLOCKED`, rather than the invalid value `status`.

### Evidence from this correction

| Check | Observed result |
| --- | --- |
| `cd client && pnpm lint` | Passed all 11 workspace tasks. |
| `cd client && pnpm build --concurrency=1` | Passed all 3 build tasks after the final workflow change. |
| Gradle wrapper `compileJava` | Passed. The checked-in wrapper shell contains a pre-existing invalid first line, so the same Gradle wrapper was invoked through `org.gradle.wrapper.GradleWrapperMain`. |
| Existing backend graph tests | Passed 11 tests across `PackageDependencyGraphValidatorTest` and `DependencyGraphValidationTest`. No test source was added or changed. |
| Existing planner suite | 92 cases passed and 18 failed. Failures include unchanged collaboration exports, date/component expectations and the old dependency heuristic expectation. |
| Full workspace typecheck | Still fails in existing collaboration tests and the package-planning test fixture's optional `healthReason`. Production application compilation passes. |
| Original seeded event in the browser | Verified package/service lists, scrolling, two endpoint selections with an empty note, enabled save action, keyboard traversal, Escape cancellation and preserved draft on reopening. The automatic check returned no supported new links and retained the original 6 package and 4 service links. |
| Narrow layout | Inspected at 390 × 844. Controls stack and the footer remains reachable. Temporary viewport override was reset. |
| Live positive example | Created an isolated local fixture with two approved packages and explicit room-layout/AV requirements. Generation produced a supported dependency, and selection saved its prepared details with `AI_REVIEWED` provenance. |
| Live existing-link review and conflict | Recreated an older unconfirmed link in that fixture. A simulated concurrent edit caused a protected conflict with no overwrite. Regeneration and acceptance updated the same dependency ID, kept the count at one, incremented its version and recorded a review activity. No handoff inputs were entered. |
| Cleanup and operating state | Removed the isolated fixture and its dependent records, closed its temporary browser tab, restored generated Next environment files, and kept the original seeded links unchanged. Frontend and backend are running. |

Browser checks used the in-app browser because Chrome DevTools could not start without an X server. There were no application errors in the original event after the final reload; React Flow emitted transient size warnings during viewport changes. The deliberately minimal verification fixture had no corporate planning record, so its unrelated automatic risk-suggestion follow-on reported that missing record. Risk generation was not validated by this fixture.

These are implementation and live smoke-check observations, not a user study, accessibility certification, deployment approval or guarantee of AI causality.
