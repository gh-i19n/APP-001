# Subsystem Review: Brief Builder content quality

## 1. Executive Summary

Brief Builder turns an anonymous author's description into a saved, editable, exportable source brief and can explicitly hand an eligible corporate brief into planning. The existing journey is implemented. Its content policy is a short generic prompt with 35 fields and no substantive coverage gate. It can therefore call an outline successful despite missing risks, commercial controls, measurement arrangements, speaker requirements and unresolved decisions.

The user's four reference documents establish useful briefing patterns. They are reference material, not verified company policy or reusable event facts. The Access Bank, Alibaba and NVIDIA files explicitly describe fictional scenarios. The Deloitte file contains conflicting years/dates, attendance (950 versus 450) and headline versus detailed budgets (£23,380,000 versus £380,000). Its detailed budget rows do add up to £380,000; the contradiction is with the headline total. These examples support a stronger structure and an explicit conflict register, not copying names, numbers, certification or approval claims.

The user requested both analysis and improvement of the generation workflow. Implementation is authorized by that request and follows this review. Model weight training, a retrieval service and new infrastructure are unnecessary for this bounded correction.

## 2. Scope

Included: public brief generation/refinement policy, canonical content, legacy compatibility, field guidance, saved-revision export, and retention of additional source context during corporate handoff.

Excluded: corporate-event analysis of uploaded documents, event approval rules, provider procurement, authentication, database reset, deployment and model fine tuning.

Related subsystems: guest capability/session storage, durable generation worker, shared document renderers, structured intake and the existing planner/client review workflow.

Evidence: `BriefDraftService`, `BriefContent`, `BriefField`, `ConfiguredBriefAuthoringGateway`, `BriefDraftDocumentGateway`, `GeneratedBriefMapper`, `BriefAttemptProcessor`, `brief-document-editor.tsx`, ADR-030 and the 31 October implementation record.

## 3. Current Behavioral Model

### Purpose
Produce a provisional source brief before an event or authenticated workspace exists.

### Actors
Guest author edits/adopts/exports; provider proposes content; worker persists a candidate; authenticated planner explicitly imports; downstream planner/client actors perform their existing reviews.

### Entry
`/`, `/brief-builder`, saved draft URL, create/manual-template request and refinement request. A browser capability scopes access; planning handoff additionally needs workspace authority.

### Journey
Description → durable attempt → provider fields → validation → first revision, or a proposed refinement → explicit apply → editable document → export or authorized handoff.

### Actions
Create, generate, retry, edit, adopt, mark not applicable, cancel, dismiss, restore, copy, export, delete and handoff. Refinements require explicit application; successful first generation shows the saved document automatically.

### States
Lifecycle `ACTIVE`, `CONVERTED`, `DELETED`; attempt `QUEUED`, `RUNNING`, `VALIDATING`, `SUCCEEDED`, `FAILED_RETRYABLE`, `FAILED_FINAL`, `CANCELLED`, `SUPERSEDED`; field `PROVIDED`, `PROPOSED`, `ADOPTED`, `UNKNOWN`, `NOT_APPLICABLE`.

### Transitions
Worker completion saves only against the current revision and active attempt. Invalid output goes to retryable failure. Saving/restoring/applying creates an immutable revision. Handoff binds a selected revision to one event.

### Feedback
Generation state and errors are surfaced. Field provenance is shown. There is no field-specific authoring guidance or distinction between a structurally substantive brief and a sparse valid object.

### Rules
35 fields, four chapters, 2,000 characters per field, source-grounded supplied values, 4,000-character intent/request limit. Validation checks shape and typed supplied values. The provider may omit most fields. Refinement preservation is prompted but server application can replace human fields without requiring an explicit per-field replacement grant.

### Permissions
Guest capability owns the public draft. Generation does not create bookings, approvals or tenant records. Corporate eligibility and import authority are enforced on the server.

### Failure Paths
Provider/network/format failures preserve revisions; cancellation and stale writes block late publication. Adding enum fields without a compatibility layer would break old stored revisions and the importer. The request DTO also hard-codes 35 edits.

### Exit
Saved draft, download, explicit import, cancellation, deletion or expiry. Downstream Understanding remains provisional and unconfirmed.

## 4. State Transition Map

| From | Trigger | Result |
| --- | --- | --- |
| Description | Generate | `QUEUED → RUNNING → VALIDATING` |
| Validating initial draft | Schema and coverage pass | Saved current-schema revision, `SUCCEEDED` |
| Validating | Invalid/incomplete output | `FAILED_RETRYABLE`, saved content retained |
| Saved brief | Refine | Candidate only; existing revision retained |
| Candidate | Author applies matching proposal | New revision |
| Legacy revision | Read | Current-schema projection with new fields unknown; stored source untouched |
| Saved brief | Export | Exact assertions and provenance with a readable document structure |
| Saved eligible revision | Authorized explicit handoff | One event and provisional source/intake |

## 5. Workflow Map

```text
Description + saved field dispositions + refinement request
  → bounded provider request with versioned policy and event patterns
  → strict field shape and initial coverage checks
  → source evidence + typed-value validation
  → current-revision / cancellation publication guards
  → saved document with field guidance
  → readable 12-section export OR explicit structured planning handoff
```

## 6. Gap Analysis

| ID | Category | Problem | Evidence | Impact |
| --- | --- | --- | --- | --- |
| BQ1 | Missing | Generic policy lacks event-specific depth and examples | Gateway inline prompt | Thin, repetitive output |
| BQ2 | Missing | No dedicated background, messages, audience needs, speakers, spaces, brand, partners, budget allocation/control, risk/fallback, privacy, evaluation, assumption/decision/conflict fields | `BriefField` | Material briefing areas cannot be reviewed separately |
| BQ3 | Fragile | Any nonempty set of proposals can succeed | `BriefDraftService.process` | A partial outline looks complete |
| BQ4 | Fragile | Field enum size is the stored-schema contract | `validate`, export and mapper loops | Naive extension breaks old drafts |
| BQ5 | Inconsistent | 35-edit request cap is separate from field taxonomy | Controller `Save` | Larger templates cannot be saved coherently |
| BQ6 | Missing | Evidence-free proposals can populate hard factual fields | `process` | Unsupported dates, counts or finances can appear in a draft |
| BQ7 | Fragile | Current provider policy is the only protection against rewriting human assertions | `process` | A refinement may replace accepted text |
| BQ8 | Inconsistent | Export exposes internal enum labels and uses four editor groupings | Document gateway/readable | Working model leaks into a business brief |
| BQ9 | Missing | Mapper assumes every field has a dedicated normalization path | `GeneratedBriefMapper` | Additional author context could be lost or projected incorrectly |

## 7. Corrected Behavioral Model

### Purpose
Generate a decision-useful source brief whose strategic, delivery, financial and evaluation content matches the event described, with honest uncertainty.

### Actors
Existing actors and authority boundaries remain the owners of the same actions. References inform policy; they do not become an external actor or authority.

### Entry
Existing public description and refinement entries. Authors still begin with a short description; known facts are captured and missing decisions are explicit.

### Journey
Generate a substantive draft → review suggestions and unresolved decisions → edit/adopt → save → export or authorized planning handoff. No additional navigation or approval step is introduced.

### Actions
Same workflow actions. Fields expose concise guidance. The author can review and apply proposed changes; existing supplied/adopted assertions are preserved unless the new request identifies the field to replace.

### States
Retain the current state vocabulary. Use `event-brief-v2` for the expanded 51-field model. Source assertions, AI suggestions, unknowns and inapplicable fields retain their distinct meaning.

### Transitions
Initial generated content must cover the full field set and core narrative responsibilities before publication. Refinements may be sparse. Legacy reads project missing additions as unknown without altering historical rows.

### Feedback
Rejected partial generation explains that a complete draft was not produced and preserves the saved revision. Field guidance explains expected content. Exports use reader-facing source labels and separate open decisions from suggestions.

### Rules
Twelve document sections; preserve the four editor/planning chapters. Use concise but developed event-specific content, objective/metric/target/method/owner/window relationships, an outcome-led programme, clear deliverables and acceptance evidence, budget basis and controls, risk/mitigation/role/fallback relationships and evaluation/follow-up. Financial/date/headcount facts require source evidence. Do not invent contracts, client approval, named suppliers, regulatory conformity or sustainability certification. User-provided conflicts remain unresolved and visible.

### Permissions
Retain guest capability privacy, session/usage limits and server planning eligibility. Quality checks never grant tenant access, spending authority or approval.

### Failure Paths
Malformed, duplicate, unknown, oversized or incomplete provider fields fail safely. Invalid typed facts remain undecided. Model/provenance decisions cannot override stale-write, cancellation or conversion locks. Additional context without a planning field is retained as review context and in the canonical source snapshot.

### Exit
Export a professional draft or enter existing provisional planner review. An export is not approval, a booking, a risk assessment sign-off or certification.

## 8. Permission Matrix

| Capability | Actor | Allowed | Conditions |
| --- | --- | --- | --- |
| Author/refine/export | Guest author | Yes | Owned live capability, quota and current revision |
| Suggest requirements | Provider | Yes | Bounded output; suggestions retain AI origin |
| Establish client approval/financial authority | Provider | No | Human workflow owns those decisions |
| Apply proposal | Author | Yes | Explicit action, matching revision |
| Import corporate event | Planner | Yes | Existing tenant permission and eligibility |
| Import social/ambiguous event | Guest/planner | No | Continue editing/exporting |

## 9. Failure Matrix

| Failure | Resulting State | User Feedback | Recovery |
| --- | --- | --- | --- |
| Partial first generation | Retryable failure | Complete draft not produced | Retry or manual template |
| Unsupported hard fact | Unknown field | Review decision in document | Author supplies value |
| Source conflict | Unresolved conflict/decision | Conflicting source statements retained | Author resolves explicitly |
| Stale/cancelled attempt | Existing terminal guard | Existing message | Continue current revision |
| Old schema | Compatible projection | New fields undecided | Edit/refine/save normally |
| Export/provider failure | Saved revision retained | Existing stable error | Retry |

## 10. Implementation Plan

1. **Behavioral correctness:** replace the generic policy with a versioned standard plus sanitized event patterns; risk: provider output remains probabilistic. Depends on reviewed references. First.
2. **State model:** add v2 fields and a strict v1 compatibility projection; risk: legacy export/import regression. Preserve original stored revisions. Before switching generation.
3. **Business rules:** require full initial field coverage and substantive core fields; withhold evidence-free hard facts; preserve accepted fields on unrelated refinements. Risk: incomplete output now fails rather than silently publishing. After v2 domain model.
4. **Permissions:** preserve existing capability/tenant/eligibility boundaries; no new grant or public data surface. Verify by static trace.
5. **API/backend:** expose guidance, align edit cap, retain new source context in handoff and record actual source schema. Risk: cross-version consumers; make API additions tolerant.
6. **UI:** reuse `FormControl` and current chapter navigation for field guidance; keep the existing workflow. Risk: more content to review; no second editor/composition.
7. **Feedback/errors:** use specific incomplete-draft errors and readable source labels in exports. Depend on common domain labels/section ordering.
8. **Cleanup/refactoring:** one shared section taxonomy for TXT/PDF/DOCX and copied source; document research, reference quality issues and compatibility. Run static checks and review the focused diff.

## 11. Verification Boundary

This review uses repository inspection and read-only DOCX content extraction. No automated tests, manual application tests or browser validation were performed under the subsystem-review skill; the developer owns manual verification. Static compilation, lint and typecheck results for implementation are recorded separately when completed. Document rendering and live AI output quality remain unverified in this pass.

Implementation checks on 1 November 2026:

| Check | Evidence |
| --- | --- |
| Backend main compilation and resource packaging | Gradle `classes` succeeded, including `compileJava` and `processResources`; invoked through `GradleWrapperMain` because the existing dirty `gradlew` was preserved |
| Frontend workspace lint | `pnpm lint`: 11 successful lint tasks, including planner, UI and API |
| API typecheck and lint | `pnpm --filter @eventorch/api typecheck` and `lint` passed |
| Focused editor lint and formatting | Both changed Brief Builder components passed ESLint; the two components and API contract were formatted with the existing Prettier configuration |
| Planner-wide typecheck | Still blocked by the prior collaboration-test missing exports/implicit types, unrelated delivery-dialog status comparison and delivery-package fixture `healthReason` type; no Brief Builder diagnostic |
| Static schema audit | 51 distinct keys; every key appears exactly once across 12 document sections; no missing/unknown/duplicate outline entries; v1 compatibility keys exactly match the 35 keys in `HEAD` |
| Diff whitespace | `git diff --check` passed |

The implementation uses one versioned policy plus four reference-derived event patterns and field guidance. Eighteen core responsibilities must contain substantive content in a first generation; six structured fields require multiple items. This is a structural quality gate, not a proof of factual or editorial correctness. Wider semantic consistency, the English named-date normalization paths, live provider success rates, exported page layout and handoff behavior have not been exercised here.

The bounded provider output allowance increases from 6,000 to 8,000 tokens to accommodate the expanded brief. Existing daily/session quotas, 90-second request timeout, concurrency and 128 KiB response cap remain in place. This can increase tokens per successful generation; no provider call, new infrastructure, migration, deployment or model fine-tuning run was performed for this change.

Brand requirements now project into the existing branding-assets list. Guest experience, risks, evaluation and other details without a dedicated corporate planning field are retained in the canonical source and planner-review context. An invalid generated date range fails safely; it no longer clears a previously accepted end date silently. Refinements that make no effective change return an actionable message rather than appending an identical proposal.

## 12. Open Questions

No implementation-blocking questions. The reference format informs Eventorch's own briefing standard; it is not a claim that an industry body mandates a particular universal template. Future feedback can tune event patterns without changing the authoring/handoff authority boundary.

Research reviewed on 1 November 2026:

- [Cvent event briefing template](https://www.cvent.com/en/blog/events/event-briefing-template): useful coverage of overview, audience, logistics, budget, programme, branding, communications, roles, risk and evaluation. Published 31 January 2024; current accessible guidance, not newly published research.
- [SFU event brief toolkit](https://www.sfu.ca/ceremonies/toolkit/conceptualization/event-brief.html): links objectives and success measures with messages, background, risk, speakers, programme and contacts.
- [EIC Sustainable Event Standards](https://insights.eventscouncil.org/Sustainability/Sustainability-Events-Standards): supports measurable environmental/social objectives, accessibility, supply-chain responsibilities and locally appropriate adaptation. A brief must never claim certification by following a checklist.

User reference files: `Access_Bank_SME_Growth_and_Innovation_Forum_2027.docx`, `Alibaba_Global_Partner_Leadership_Retreat_2027.docx`, `Deloitte_Leadership_Summit_2027_Event_Brief.docx`, and `NVIDIA_Enterprise_AI_Innovation_Launch_2027.docx`, read from `/home/i19n/Documents/test-briefs/`. Raw documents and personal contact details are not added to the prompt corpus or repository.
