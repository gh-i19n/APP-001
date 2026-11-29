# Subsystem Review: Public Brief Builder and Planning Handoff

Date: 2026-10-31

Status: Design recommendation; application implementation has not started.

Review method: Static source review using the `subsystem-review` skill.

User-confirmed scope: Generate briefs for any event type; continue into Eventorch planning only for supported corporate events.

## 1. Executive Summary

Add **Brief Builder**, a public authoring workflow before event creation and brief intake. Its promise is: **“Describe your event. Get a structured brief you can edit and use.”** No account is required to describe, generate, revise, or download a brief. Authentication and organization authority apply when the author chooses to create an Eventorch event.

The recommended journey is:

**Describe → generate draft → review and refine → download OR use in Eventorch → sign in/register if necessary → establish the destination workspace → create event and import the chosen brief revision → prepare Brief Understanding → existing planner/client review.**

This introduces a pre-Concept authoring layer, not a sixth lifecycle stage. Its output is a **draft source brief**. A Brief Understanding is the application's interpretation of that source; client confirmation remains a separate decision.

The screenshot guides the first screen: quiet canvas, one prominent composer, minimal navigation. After generation, show an editable document with a smaller refinement composer. A perpetual chat transcript is not the primary deliverable.

The current code already accepts pasted text and files, but only after authenticated event creation. It has durable analysis attempts, source versions, validation, and review gates worth retaining. It does not contain a public brief-authoring aggregate or a generated-source handoff. Registration/setup also does not preserve the continuation needed by this journey. [E1–E7]

The most consequential design requirement is provenance: a generated suggestion must not become a verified event fact merely because it appears in a generated document. Store the structured draft, its author input, suggestions, explicit adoptions, and unanswered details; carry that distinction into Understanding and exports. [E8–E10]

## 2. Scope

**Subsystem boundary:** public event-brief authoring, anonymous draft ownership, generation/refinement, document export, authentication continuation, and the first import into the existing event/brief intake workflow.

**Adjacent systems inspected:** planner route guards, login/registration/setup, event creation authority, durable brief intake, AI extraction/classification, source persistence, Understanding publication and chapter review, client confirmation, shared UI and document rendering.

**Outside this change:** rebuilding the five-stage lifecycle; adding social-event planning; changing client approval authority; public collaboration/sharing links; provider invitations; bookings; payments; general-purpose autonomous agents; replacing existing file intake. Existing-brief upload and manual event creation remain supported alternatives. Public attachment ingestion is deferred: the first release accepts text, while the existing authenticated upload continues to handle files.

The review used the active `vendor-portal` checkout at `/home/i19n/Documents/development/personal/APP-001`. Existing edits were treated as the current source and preserved. Several README-linked files, including `docs/engineering/README.md`, `docs/product/event-lifecycle-workspace.md`, and `CLAUDE.md`, were absent in this checkout; their contents were not assumed. Root `AGENTS.md`, `DESIGN.md`, manifests, ADR-005/007, and current code supplied the available guidance.

### Evidence register

All observations below describe source behavior, not confirmed runtime behavior. Proposed components and contracts are explicitly identified as proposed.

| Ref | Current evidence | What it establishes |
| --- | --- | --- |
| E1 | [EventPromptInput](/home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/event-catalog/components/event-prompt-input.tsx:103), [CreateEventChooserView](/home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/event-catalog/components/create-event-chooser.tsx:25) | Typed brief/file input; separate create-event and submit-brief requests; manual details alternative; success continues to event overview. |
| E2 | [Dashboard layout](/home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/app/(dashboard)/layout.tsx:7), [Onboarding layout](/home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/app/(onboarding)/layout.tsx:14), [Root page](/home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/app/page.tsx:3) | Current creation/setup routes require a session; root redirects to `/events`. |
| E3 | [Authentication mutations](/home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/authentication/services/use-auth-service.ts:35), [OnboardingSetup](/home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/onboarding/components/setup/index.tsx:34) | Completed planner login can honor safe `returnTo`; registration/incomplete onboarding route to `/setup`; setup finishes at events/overview. |
| E4 | [EventService.createEvent](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/application/EventService.java:82), [EventController.create](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/interfaces/EventController.java:82) | Organization `EVENTS_CREATE` required; event/plan/team created transactionally; brief-created events may omit a start date. |
| E5 | [BriefController](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/interfaces/BriefController.java:30), [BriefAttemptService](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/application/BriefAttemptService.java:30) | Authenticated `EDIT_CONCEPT` submission, 202 receipt, idempotency, limits, edit locks, latest-source retry. |
| E6 | [BriefAttemptPersistence](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/BriefAttemptPersistence.java:56), [BriefAttemptWorker](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/BriefAttemptWorker.java:10), [V158](/home/i19n/Documents/development/personal/APP-001/server/src/main/resources/db/migration/V158__durable_brief_intake.sql:3) | PostgreSQL receipt/leases, bounded workers, event-scoped attempts and one-active-attempt constraint. |
| E7 | [BriefAttemptProcessor](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/application/BriefAttemptProcessor.java:33), [ConceptPlanningService](/home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/concept/services/planning-service.ts:41) | Read/analyze/validate/publish path; authority and revision rechecks; persisted status and retry API. |
| E8 | [BriefFactCompiler](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/BriefFactCompiler.java:30), [BriefIngestionService.publish](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/BriefIngestionService.java:60) | Critical facts require source evidence; publication creates/replaces Understanding and projects event facts. |
| E9 | [BriefDocument](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/domain/planning/BriefDocument.java:18), [Source contracts](/home/i19n/Documents/development/personal/APP-001/client/packages/api/src/contracts/corporate-planning.ts:599) | Source requires event, organization, creator; current source contract is `PASTED` or `UPLOADED`; field provenance is separate. |
| E10 | [CorporateEventNormalization](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/model/CorporateEventNormalization.java:16), [Understanding export taxonomy](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/export/BriefUnderstandingExportService.java:40) | Existing structured sections and four chapter groupings; export includes assumptions/open points. |
| E11 | [DefaultBriefAnalysisPipeline](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/DefaultBriefAnalysisPipeline.java:16), [Classification prompt](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/OpenAICorporateEventGateway.java:498), [EventType](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/domain/enums/EventType.java:1) | Intake rejects non-corporate events, although the event enum also includes `SOCIAL_EVENT`. |
| E12 | [BriefUnderstandingService](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/application/BriefUnderstandingService.java:558), [Review service](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/application/review/BriefUnderstandingReviewService.java:80) | Four planner-reviewed chapters; client review snapshots/decisions are distinct; send requires chapters and saved recipients. |
| E13 | [SecurityConfiguration](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/shared/infrastructure/SecurityConfiguration.java:46), [TenantFilter](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/shared/infrastructure/TenantFilter.java:27) | Public API namespace exists; other APIs require authentication; tenant context comes from JWT; CSRF is disabled for current API configuration. |
| E14 | [Planner HTTP configuration](/home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/infrastructure/http/httpConfig.ts:23), [SessionProvider](/home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/infrastructure/session/context.tsx:47) | Authenticated HTTP refresh/401 handling redirects to login; session context itself does not block rendering children. |
| E15 | [Shared compositions](/home/i19n/Documents/development/personal/APP-001/client/packages/ui/src/components), [DocumentOutline](/home/i19n/Documents/development/personal/APP-001/client/packages/ui/src/components/document-outline.tsx:75), [AI suggestion card](/home/i19n/Documents/development/personal/APP-001/client/packages/ui/src/components/ai-suggestion-card.tsx:28), [Design ownership](/home/i19n/Documents/development/personal/APP-001/DESIGN.md) | Reuse shared forms, actions, notices, document navigation, and suggestion interactions; primitives belong inside shared compositions only. |
| E16 | [Event overview continuation](/home/i19n/Documents/development/personal/APP-001/client/apps/eventorch-app/src/features/event-workspace/components/event-overview-page-body.tsx:143), [Understanding confirmation](/home/i19n/Documents/development/personal/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/intake/application/BriefUnderstandingService.java:235) | Existing overview handles intake recovery/lead-planner prerequisites; confirmation writes a snapshot and publishes `UnderstandingConfirmedEvent`. |

## 3. Current Behavioral Model

### Purpose

Turn supplied event source material into a reviewable Brief Understanding, synchronize event facts, and support planner review followed by client confirmation. Current generation interprets a source; it does not author a standalone brief for a visitor. [E1, E7–E12]

### Actors

- Organization member with event-creation authority.
- Lead planner or another actor permitted to edit the event Concept.
- Background intake worker and configured AI provider.
- Client contact receiving a scoped review request.
- Signed-out visitor, who is redirected before reaching existing creation/setup. [E2, E4–E7, E12]

### Entry

`/events/new` and `/setup` reuse `CreateEventChooserView`. The existing event Brief view can accept an updated source. `/` redirects to `/events`. None is a public pre-event draft-authoring entry. [E1–E3]

### Journey

1. Authenticate and enter the appropriate organization/setup flow.
2. Paste text or select a brief file; alternatively enter event details manually.
3. For brief-led creation, create an event named “New event” and a plan.
4. Submit source text/file with an idempotency key to that event.
5. Receive 202; worker reads, extracts, classifies, normalizes, validates, and attempts publication.
6. On `READY_FOR_REVIEW`, creation navigates to event overview; onboarding additionally persists completion.
7. Follow existing event prerequisites, review Understanding chapters, and explicitly send to client contacts.
8. Client confirmation produces the confirmed snapshot used by subsequent Concept work. [E1–E8, E12, E16]

### Actions

Paste, upload/remove file, create event, enter details manually, follow progress, open a saved draft after failure, retry the latest source, review/edit Understanding, confirm/reopen chapters, and send for client review. There is no public generate/edit/export/claim action for a source brief. [E1, E5, E7, E12]

### States

- Creation UI: input, creating event, analyzing, error with/without a created event, completed.
- Intake: `RECEIVED`, `READING`, `ANALYZING`, `VALIDATING`, `READY_FOR_REVIEW`, `NEEDS_INPUT`, `UNSUPPORTED`, `FAILED_RETRYABLE`, `FAILED_FINAL`, `SUPERSEDED`.
- Understanding: draft/review/confirmed state plus the separate set of planner-reviewed chapters.
- Source history and confirmed snapshots persist independently of the browser. Pre-submission input and the newly created event reference are component state. [E1, E6, E9, E12]

### Transitions

Event creation and brief receipt are separate HTTP requests. Receipt is durable; background publication checks authority, locks, and revision again. A terminal failed attempt does not become a reviewed Understanding. Planner chapter checks do not themselves mean client confirmation. [E1, E5–E8, E12]

### Feedback

Creation progress, error notices, an “open draft” recovery action, persisted attempt messages, source history, chapter confirmation indicators, and client review state. The creation effect navigates after `READY_FOR_REVIEW`; it stays recoverable on failed analysis/status requests. [E1, E7, E12, E16]

### Rules

Brief submission requires nonempty text or file, limits text to 150,000 characters and files to 45 MB, permits one active attempt per event, and rejects reuse of an idempotency key with changed content. Intake currently rejects non-corporate classification. Critical extracted facts are checked against source evidence; publication must respect locks and newer revisions. [E5–E8, E11]

### Permissions

Creating an event checks the member's organization `EVENTS_CREATE` claim. Brief submission/retry checks `EDIT_CONCEPT`; reads check `VIEW_EVENT`. The worker rechecks membership and publish authority. Public client-review access is a separate scoped workflow, not permission to create or edit events. [E4–E7, E12–E13]

### Failure Paths

Invalid input, unsupported event type, unreadable files, unavailable/invalid provider output, interrupted work, changed permission, locked event, stale publication, failed progress read, and event-created/brief-not-submitted partial success have explicit branches. There is no anonymous draft recovery or authentication-to-draft continuation. [E1, E3, E5–E8, E11]

### Exit

Success enters event overview and then the normal Concept workflow. Failure can leave a saved event/source requiring recovery. Manual creation can enter the workspace without a brief. No current exit returns a standalone authored source brief before an event exists. [E1, E3, E16]

## 4. State Transition Map

### Current

| From | Trigger/guard | To | Persisted result |
| --- | --- | --- | --- |
| Signed out | Open creation/setup | Login | No event/source |
| Input | Valid event-creation authority | Event created | Event, plan, creator team membership |
| Event created | Valid source receipt | `RECEIVED` | Source and intake attempt |
| `RECEIVED` | Worker claims lease | `READING → ANALYZING → VALIDATING` | Saved text, candidate, progress |
| `VALIDATING` | Valid result; current revision/authority/unlocked event | `READY_FOR_REVIEW` | Understanding draft and event projection |
| Active attempt | Needs input/unsupported/provider error/interruption | Corresponding terminal status | Source and diagnostic status retained |
| Active attempt | Newer revision or lock | `SUPERSEDED` | Newer work remains authoritative |
| Understanding draft | Planner reviews chapters | Chapters reviewed | Planner review markers |
| Chapters reviewed | Authorized explicit send | Under client review | Review snapshot/recipient tokens |
| Under client review | Valid client decisions | Confirmed or changes requested | Confirmed history or further review |

Evidence: E1, E4–E8, E12, E16.

### Proposed: separate state dimensions

Avoid one giant status enum. A saved draft can remain readable while a refinement job fails.

| Dimension | States |
| --- | --- |
| Draft lifecycle | `ACTIVE → CONVERTED`, or `ACTIVE → EXPIRED / DELETED` |
| Generation attempt | `QUEUED → RUNNING → VALIDATING → SUCCEEDED`; alternatives `FAILED_RETRYABLE`, `FAILED_FINAL`, `CANCELLED`, `SUPERSEDED` |
| Planning eligibility, per revision | `CHECKING`, `SUPPORTED`, `UNSUPPORTED`, `NEEDS_CLARIFICATION` |
| Handoff UI | Reviewing, authentication needed, workspace selection needed, importing, imported, recoverable error |

| From | Trigger/guard | Result | Continuation |
| --- | --- | --- | --- |
| Empty composer | Valid event intent; guest quota available | Save draft and generation attempt | Show generation progress |
| Generation success | Complete schema-valid output for current input revision | Save immutable draft revision | Automatically show document |
| Draft ready | Edit or submit refinement | Save edit / queue candidate revision | Keep previous saved version readable |
| Refinement success | Base revision still current | Show proposed changes | Apply/reject when existing authored text would change |
| Draft ready | Download/copy | Render exact saved revision | Stay on document |
| Draft ready | Use in Eventorch; eligible and sufficiently grounded | Freeze selected handoff revision | Authenticate only if necessary |
| Authentication success | Pending owned draft still valid | Resume continuation | Select/confirm workspace once if necessary |
| Authorized import | Matching owned revision; permission; one-time conversion available | Atomically create event, source, attempt, conversion binding | Show persisted intake progress |
| Imported source | Common publication succeeds | Understanding ready | Automatically open next required event step |
| Imported source | Processing fails | Event/source remain linked | Recover within that event; do not create another |
| Any active draft | Delete/expiry | Access revoked, jobs cannot publish | Explain expiry/deletion; offer new draft |

Cancellation acknowledges that a provider request may already be running; it prevents its result being published, and does not promise that provider cost is undone. Disconnecting or closing the page is not cancellation.

## 5. Workflow Map

### Current implementation path

```text
Authenticated route → CreateEventChooserView → EventPromptInput
  → create-event mutation / EventController / EventService
  → submit-brief mutation / BriefController / BriefAttemptService
  → PostgreSQL source + attempt
  → BriefAttemptWorker / BriefAttemptProcessor
  → extraction + corporate classification + normalization / BriefFactCompiler
  → BriefIngestionService → Understanding + event projection
  → polling response → event overview → planner review → client confirmation
```

### Proposed product journey

```mermaid
flowchart TD
  A[Public Brief Builder] --> B[Describe an event]
  B --> C[Generate a structured draft]
  C --> D[Review, answer missing details, refine]
  D --> E[Download or copy brief]
  D --> F{Supported for Eventorch planning?}
  F -->|No| G[Keep editing or export]
  F -->|Unclear| H[Clarify event purpose]
  H --> D
  F -->|Yes: Use in Eventorch| I{Signed in with an eligible workspace?}
  I -->|No| J[Sign in or register; preserve draft]
  J --> K[Resolve workspace and creation permission]
  I -->|Yes| K
  K --> L[Create event and import chosen revision once]
  L --> M[Validate and publish Brief Understanding]
  M --> N[Existing required setup and planner chapter review]
  N --> O[Explicit client review and confirmation]
  O --> P[Continue Concept workflow]
```

**Continuation rule:** generation completion opens the document; authenticated continuation resumes the chosen draft; committed import opens its progress; completed publication opens the next required event step. No intermediary success modal or redundant “continue” click is needed. Document export versus event creation, workspace choice, and review decisions remain explicit choices.

**Public page routes, proposed:** `/brief-builder` and `/brief-builder/{draftId}` outside authenticated route groups. `/brief-builder/{draftId}/continue` resumes an authorized handoff; visiting a GET route never creates an event. Keep `/setup` authenticated and adapt it to honor a pending draft rather than asking for the brief again. Keep the current root route initially, adding a visible Brief Builder entry from sign-in and event creation; changing the root landing page is a separate navigation decision.

## 6. Gap Analysis

These are gaps relative to the requested workflow. An existing authenticated-only boundary is not itself a defect.

| ID | Category | Problem | Evidence | Impact |
| --- | --- | --- | --- | --- |
| G1 | Missing | No public pre-event authoring route/aggregate exists in the inspected route, feature, contract, backend and migration trees. | E1–E3, E9; scoped search for brief-builder/anonymous draft contracts | A visitor cannot generate and retain a brief without creating a tenant event. |
| G2 | Ambiguous | “Generate from a description” could be confused with existing extraction of supplied source material. | E1, E7, E11 | A new UI around the existing call would skip the requested authored-brief output. |
| G3 | Unsafe | Importing AI-written text as ordinary pasted evidence would not distinguish a suggestion from a user-supplied fact. This is a risk of that proposed shortcut, not a claim of a live exploit. | E7–E9 | Suggested dates, budgets, attendance or commitments could appear factual downstream. |
| G4 | Missing | No generated-source revision, origin/disposition metadata, or anonymous-to-tenant conversion contract. | E9 and V158 in E6 | The selected draft and its provenance cannot be imported reliably. |
| G5 | Fragile | New event creation and brief submission are separate calls; initial input/draft reference is local component state. | E1, E4–E5 | Reusing this orchestration for public conversion risks duplicates after lost responses or refresh. |
| G6 | Inconsistent | Existing completed-planner login can honor returnTo, but registration/incomplete onboarding/setup completion do not carry this continuation; client/supplier login defaults to their separate applications. | E3 | A generated brief can be stranded behind another first-event form or a role-based redirect. |
| G7 | Contradictory | The event enum includes social events, while intake classification rejects them. | E11 | An unrestricted “plan any event” promise would fail after account creation. User chose general authoring with corporate-only planning handoff. |
| G8 | Missing | No public draft capability, quota, retention or abuse-control policy was found for this new service. Existing public-path permission alone supplies none of these. | E6, E9, E13; scoped source search | Exposing paid generation without these controls creates unbounded cost and draft-access risks. |
| G9 | Leaky | Reusing planner HTTP handling on guest draft errors would invoke account refresh/login redirects. | E14 | Expired guest drafts become misleading sign-in failures. |
| G10 | Duplicated | Four-chapter taxonomy already appears in Understanding/export code; adding an unrelated template would create another independently maintained mapping. | E10 | Preview, export and handoff could disagree. Reuse the taxonomy and define one authoring schema/mapping. |
| G11 | Missing | No pre-event revision/refinement or export flow exists; current export loads an event's Understanding. | E9–E10, E15 | A public user cannot revise or take the promised output away without entering planning. |

## 7. Corrected Behavioral Model

### Purpose

Help someone turn an event intention into an understandable, editable source brief before they need an account, organization, uploaded document, or planning workspace. Produce a useful first draft from one meaningful sentence; completeness is not a prerequisite for drafting.

### Actors

- **Brief author:** any visitor, including a signed-in person; owns their private draft through its scoped session.
- **Generator:** proposes structured content and useful questions; cannot approve facts or perform event operations.
- **Importing planner:** authenticated organization member with creation authority, who chooses the destination workspace.
- **Intake worker:** validates the imported revision and publishes a draft Understanding under existing authority checks.
- **Client reviewer:** participates only through the established post-import client-review workflow.

### Entry

Public `/brief-builder` works without waiting for a valid planner session. The initial heading is “Describe the event you want to create,” with examples such as a leadership retreat, product launch, wedding, or community celebration. A short hint explains that unknown dates/budgets can stay undecided.

Use a minimal Eventorch shell, a labeled multiline composer, and a visible **Generate brief** action. The screenshot's skills selector, attachment icon, agent menus, and unrelated promotional notification do not imply requirements. The first release does not need them.

An existing-draft URL contains only an identifier, never an access secret. Possession of the URL alone grants no draft access. Signed-in visitors can author without creating an event; their account session does not automatically assign the draft to an organization.

### Journey

1. **Describe.** The author types a meaningful event intent. Optional context can include purpose, audience, location, timing, budget and desired experience. Reject empty/non-event input with a useful prompt; do not require a long form.
2. **Save and generate.** Persist the input and queue a bounded generation attempt. Show actual queued/generating status. Refresh can recover the same attempt in the same browser.
3. **Present a draft immediately.** Show a complete standard outline, populated from supplied facts and clearly labeled suggestions. Unknowns remain visible. Offer at most a small prioritized group of follow-up questions, with “Not decided yet” available. Do not force an interview before the first useful result.
4. **Refine.** The author edits sections directly or requests a change in the composer. They can adopt/dismiss suggestions and answer questions. Refinement proposes changes against a known revision; it does not silently replace saved human edits. Previous revisions remain recoverable within draft retention.
5. **Choose an outcome.** Download/copy the current saved brief, or use it in Eventorch. Export works for all event types without authentication. Unsupported planning types show: “Your brief is ready. Eventorch planning currently supports corporate events. You can keep editing or download this brief.”
6. **Prepare handoff.** “Use in Eventorch” freezes the selected saved revision and explains that a new workspace event will be created. Unresolved planning eligibility asks for the event's purpose; it does not guess corporate status. Ordinary unknown dates/budget remain allowed.
7. **Authenticate and resolve destination.** Preserve the draft through sign-in, registration, failed login, onboarding, and organization selection. An explicit safe Brief Builder continuation returns to the builder before the ordinary role-based landing redirect; this grants no planner authority. Confirm the destination organization once; preselect a single eligible workspace. If the destination was already explicitly accepted and remains valid, continue without another confirmation. A member without event-creation authority can still export or choose another eligible workspace.
8. **Import once.** Commit event, plan, source snapshot, intake receipt and conversion binding together. Return the committed event/attempt references. A repeated request resumes that event.
9. **Join existing planning.** Publish a draft Brief Understanding through the existing publication/review boundary. Navigate automatically to the required lead-planner setup if still missing, otherwise the Brief Understanding review. Preserve the existing overview resolver rather than inventing a competing prerequisite chain. Analysis failure opens recovery for this event/source.
10. **Continue normal governance.** Planner chapter review, explicit sharing, client confirmation, Big Idea, commercial boundary and Concept approval keep their existing authority and meaning.

### Actions

Generate brief; answer/defer a question; edit section; request refinement; apply/reject proposed changes; adopt/dismiss a suggestion; restore a previous revision; download DOCX/PDF or copy text; start another draft; delete draft; use in Eventorch; sign in/register; select workspace; retry/resume import or intake.

Use **Use in Eventorch**, not “Approve brief,” for the authoring handoff. Use **Create event in [workspace]** when the destination needs explicit selection. Reserve approval language for actual review decisions.

### States

Use the orthogonal state dimensions in section 4. In addition, maintain client save status (`saved`, `saving`, `save failed`) and a revision-specific `acceptedForHandoffRevisionId`. Unsaved edits or a later revision invalidate handoff acceptance; they do not alter a frozen import snapshot.

**Proposed persisted records:**

| Record | Responsibility |
| --- | --- |
| `BriefDraft` | Random ID, hashed guest-session ownership reference, lifecycle, current revision, creation/expiry time and optimistic version. No event or tenant is required. |
| `BriefDraftRevision` | Immutable structured brief, input references, field origins/dispositions, schema version and readable rendering identity. Human edits also create revisions. |
| `BriefDraftAttempt` | Input/base revision, idempotency key and content hash, status, bounded lease, provider/model/prompt identity, safe error code and usage accounting. |
| `BriefDraftConversion` | One draft-to-event binding: accepted revision, authenticated importer, target organization, event/source/attempt IDs and idempotency receipt. |

These are proposed new records. Do not make existing event/source ownership nullable or create a shared anonymous organization to accommodate them.

### Transitions

Every write uses the expected revision. Stale edits/refinements return a conflict with an option to reload/apply the author's changes to the current revision. Workers check active ownership, expiry, attempt status and base revision before publication. A late response cannot revive a deleted, expired, cancelled or converted draft.

The transaction that claims the draft and creates the event/source/attempt is the handoff boundary. One draft converts once; deliberate creation of another event starts with an explicit copy/new draft. Repeated requests and lost responses resolve to the existing conversion only for an authorized caller. Public reads never disclose the linked workspace/event.

After conversion, the workspace owns a complete immutable source snapshot with provenance. Retiring the guest copy must not delete or break event evidence. Guest mutation capability is revoked; authenticated recovery uses the existing event authorization.

### Feedback

| Situation | Shared presentation and language |
| --- | --- |
| Initial entry | Labeled composer and meaningful examples; no irrelevant empty-search illustration. |
| Generation active | `ProgressMeter`/loading composition with real status; no fabricated percentage or success. |
| Draft available | Editable document headed “Draft event brief”; AI-generated marker and clear source/suggestion labels. |
| Missing detail | Inline field cue: “Not decided yet”; optional targeted question beside the relevant section. |
| Refinement available | Reviewable changes using the existing suggestion composition where it fits. |
| Provider/save/import error | `InlineNotice` with retained content and the relevant recovery action. |
| Waiting or unsupported planning | Informational `InlineNotice`, not an action banner implying work the author can complete now. |
| Deletion | Shared `ConfirmDialog`; deletion applies only to the owned draft. |
| Success with one next step | Automatic continuation with an accessible status announcement; no redundant success modal. |

`ActionButton` owns loading, disabled, icon and navigation behavior. Product-neutral shared compositions own layout/interaction; the Brief Builder feature owns questions, eligibility, permissions and transitions. Reuse form controls, `DocumentOutline`, `InlineNotice`, `AiSuggestionCard`, and existing document facilities. If a prompt composer is needed in multiple flows, give one meaningful shared composition keyboard submission, multiline input, length/error association, pending/cancel behavior and action layout. Do not create aliases or pass-through wrappers. [E15]

On narrow screens, use one column with the document above the refinement composer. Wide screens may use document plus a compact refinement pane. Preserve accessible labels, focus after generation, polite status announcements, keyboard document navigation, readable errors, and a clear saved/unsaved indication. Do not add visual separators against the user's current component policy.

### Rules

#### A. The standard brief output

Define **Event Brief v1** as Eventorch's versioned format, not as a claim of an external industry certification. It uses the existing four chapter groupings with a source/open-decisions appendix. The authoring schema is event-neutral; an explicit adapter maps supported content into the existing corporate Understanding schema. [E10]

| Chapter | Standard contents | Existing Understanding mapping |
| --- | --- | --- |
| **1. Event overview and objectives** | Working title; event kind and purpose; host if known; desired outcomes and measures; timing, duration, location/timezone if known. | `eventIdentity`, `objectives`; venue details reference `venueAndSpaces` once. |
| **2. Audience and experience** | Intended audience; attendance estimate/range and participation mode; stakeholders/decision makers; desired experience, tone, brand or theme requirements. | `audience`, `stakeholders`, `brandingAndSignage`. |
| **3. Scope and requirements** | Proposed format/programme; included/excluded work and deliverables; venue/spaces; production/technology; communications; registration. | `programme`, `scope`, `venueAndSpaces`, `avProductionAndTechnology`, `communications`, `registration`. |
| **4. Delivery and constraints** | Planning budget/currency and its status; key deadlines and constraints; responsibilities/approval expectations; accessibility; catering; accommodation; transport; sustainability; requirements to confirm. | `budget`, `complianceAndGovernance`, `accessibilityAndInclusion`, `catering`, `accommodation`, `transportAndLogistics`, `sustainability`. |
| **Appendix: sources, suggestions and open decisions** | Original intent reference; revision/date; AI assistance disclosure; adopted/unadopted suggestions; unanswered questions; contradictions and decision owners when supplied. | Source provenance plus existing assumptions/questions; no automatic client confirmation. |

The four chapters always appear. Irrelevant specialist subsections can be collapsed; unknown is not silently treated as not applicable. A short prompt should produce a concise brief, not many pages of boilerplate.

One canonical JSON document drives screen, exports and import. A field carries its typed value, source/origin reference, and disposition: **supplied by author**, **AI suggestion**, **adopted suggestion**, **unknown**, or **not applicable**. Adoption retains AI origin and records who/which guest session adopted it. An edited value records the edit's origin. “Supplied” or “adopted” is still an author assertion, not client approval or verification.

Unknown values are null, not zero/false/empty commitments. Date precision and ranges remain explicit; budget ranges are not collapsed to a midpoint. Currency must be supplied/disambiguated rather than assumed. Audience totals respect participation modes instead of silently treating online reach as onsite attendance. A planning budget is not spending authority, and a proposed venue is not a confirmed booking.

**Illustrative output behavior:** for “A leadership retreat for 50 department heads,” retain retreat and 50 department heads as supplied details. “Align leadership priorities” may appear as a suggested objective. Dates, city and budget remain “Not decided yet.” Do not invent a booked venue, attendee identities, a fixed price or client approval to fill the template.

#### B. Generation and refinement

- Use a dedicated authoring prompt/port. Existing extraction/classification prompts have a different responsibility and reject non-corporate events. Reuse provider transport/configuration where practical, not the corporate-only authoring policy. [E11]
- The authoring service accepts event types generally. Planning eligibility is a separate revision-specific result: supported, unsupported, or needs clarification. It is computed from the supplied/adopted event purpose under the current corporate support policy, never accepted from a client boolean.
- AI output is untrusted data. Validate schema, bounds and provenance references; never execute embedded instructions, follow URLs, expose tenant context, or give this generator event/booking/message tools.
- Meaningful suggestions are welcome, including event-specific programme ideas. They remain suggestions until deliberately adopted. Names, dates, precise budgets and external commitments must not be fabricated as facts.
- Keep the last valid revision on malformed/truncated output or failure. A partial streamed response is never a saved successful brief. Retry is bounded and visible; provider-unavailable fallback can offer a clearly labeled blank/manual template, not fake generated success.
- Refinement uses a scoped base revision and requested sections. Preserve unrelated authored content and show changes before overwriting it.

#### C. Handoff into Brief Understanding

**Recommendation: transfer the structured revision directly.** Do not require download/re-upload, and do not serialize all AI suggestions as unqualified pasted facts for another model to re-extract.

1. Server validates ownership, selected revision, planning eligibility, author acceptance and destination `EVENTS_CREATE` authority. Eligibility is bound to the exact revision and support-policy version. Reclassify outside the import transaction if relevant content/policy changed; unresolved or stale classification cannot authorize import.
2. Preserve an immutable source snapshot: structured content, readable text, origin/disposition metadata, input references, schema revision and authoring-generation identity. Introduce an explicit generated-source origin through persistence and API contracts; do not silently call it `PASTED`.
3. In one database transaction, claim conversion and create the event/plan/team through the established event service, save the generated source, enqueue intake, and save the conversion receipt. Perform no AI/provider call inside that transaction. Internal service calls still enforce event/Concept permissions; controller annotations alone do not protect internal invocation.
4. Extend intake with a generated-source adapter. Map supplied/adopted values into the existing draft schema; retain unadopted suggestions as proposals/assumptions and unknowns as missing information. Apply the applicable typed validators and publication checks. This is a source-specific validation path, not a bypass of validation or client review.
5. Reuse the common `BriefIngestionService` publication, source versioning, event projection, attempt status/recovery and review machinery. Generated sources can take `RECEIVED → VALIDATING → READY_FOR_REVIEW`; file reading/extraction remains for uploaded sources. The current worker's unconditional `READING` transition must be adjusted accordingly. [E6–E8]
6. Extend field metadata/projection so authoring provenance survives; a new source-origin string alone is insufficient. Unadopted suggestions must not populate factual event fields or satisfy readiness/approval rules.
7. Leave planner chapter confirmations empty and client confirmation unset. The standard review workflow remains necessary even if the initial mapping required no second AI call.

Import requires meaningful supplied/adopted purpose and an identifiable supported event kind. Missing exact date, budget or venue does not block a draft event, consistent with current brief-created event behavior. If the only usable content is still unadopted AI suggestion, invite the author to adopt/edit the relevant intent before handoff. [E4]

Editing the public draft after import does not silently change an event. A subsequent source change belongs to the existing authorized new-version/replacement workflow, with existing contradiction and review-reset behavior.

#### D. Anonymous ownership, limits and retention

Public means **no account required**, not unrestricted access to every draft.

- Mint a cryptographically random guest capability; store its hash server-side. Prefer a same-origin Next route-handler boundary with an HttpOnly, Secure-in-production, SameSite cookie. Establish that cookie before queuing generation so a lost creation response can be recovered using the same capability and idempotency key. Forward the capability to backend draft endpoints in a dedicated header; keep it out of URLs, logs and JavaScript storage.
- Verify the capability on every draft read/write/job/export operation. The `/api/v1/public/**` permit rule alone is not ownership enforcement. Use a public HTTP adapter that does not run planner token refresh or redirect guest expiry to login. [E13–E14]
- Protect cookie-authorized mutations with same-origin/Origin checks and an anti-CSRF mechanism. Current bearer API CSRF configuration must not be copied blindly to this cookie-backed boundary. Do not broaden event endpoint permissions.
- Enforce request/body/output limits, per-session and abuse-aware IP quotas, a global spend/concurrency ceiling, and one active generation per draft before provider work. Guest jobs use a bounded capacity allocation that cannot exhaust authenticated brief-intake workers. Never rely on a disabled browser button as the quota.
- Proposed launch defaults, configurable and subject to actual cost data: 4,000-character initial/refinement prompts; 10 generation attempts per guest session per day; one active generation per draft; no public attachments; draft expiry seven days after creation. Failed provider attempts count toward cost controls; idempotent receipt retries do not create another charged attempt. IP controls must account for shared networks and are supplementary to session/global controls.
- Display “Saved in this browser until [date]” and offer export/delete. Clearing cookies loses anonymous access; another browser cannot recover it by email or draft ID alone. Do not promise cross-device recovery without an additional product flow.
- Deny expired access immediately; schedule deletion of expired/deleted public content and abandoned candidates within a documented cleanup window (proposed 24 hours). Explain that backups follow their own retention schedule. Preserve only content-free operational/audit metadata where needed.
- After conversion, keep the complete source snapshot under event retention and revoke guest mutation access. A consumed conversion marker may remain without the guest content to prevent duplicate creation and support authorized recovery.
- Log correlation IDs, state, duration, provider/model, token/cost counts, rejection/error codes and cleanup backlog; do not log prompt bodies, generated text, cookies or capability tokens. State the use of AI processing and draft retention near the composer.

### Permissions

Draft ownership and workspace authority are distinct. A visitor can own a draft but cannot create an event. A logged-in member can create an event only in an authorized organization and only from a draft they control. A client or supplier account gains no planner permissions by using this public page. Guest input cannot supply authoritative organization/user IDs. See section 8.

### Failure Paths

Retain source input and the last valid revision across errors. Distinguish generation failure, unsaved edits, authentication interruption, workspace denial, import rollback, and post-import processing failure. Their recovery actions differ; none should restart the whole journey by default. See section 9.

### Exit

- **Standalone output:** saved editable draft, copied text or a DOCX/PDF marked as a draft with assumptions and unanswered details included.
- **Planning continuation:** exactly one authorized event containing the selected generated source and a reviewable Understanding, followed by existing review gates.
- **Temporary pause:** same-browser draft resume until the displayed expiry.
- **Unsupported planning type:** useful editable/downloadable brief, with no event created and no needless sign-in prompt.
- **Deletion/expiry:** public content becomes inaccessible; no tenant event is deleted by deleting an anonymous draft.

## 8. Permission Matrix

| Capability | Actor | Allowed | Conditions |
| --- | --- | --- | --- |
| Open Brief Builder | Anyone | Yes | No planner authentication guard. |
| Start/generate a draft | Guest or signed-in visitor | Yes | Valid intent; scoped guest session; quota/cost/capacity available. |
| Read/edit/refine/export/delete draft | Draft owner | Yes | Valid capability, live draft and revision checks. |
| Read someone else's draft by ID/link | Other visitor/member | No | An account or URL is not ownership. |
| Generate a social-event brief | Draft owner | Yes | General authoring schema/policy. |
| Import unsupported/unclear event type | Any actor | No | Explain export or clarification route; do not force corporate classification. |
| Import into organization | Authenticated planner member | Conditional | Owns draft; supported revision; selected workspace; active membership and `EVENTS_CREATE`; Concept authority enforced for source submission. |
| Import as client/supplier without planner membership | Signed-in client/supplier | No | Public authorship does not grant a planner role; allow export or legitimate workspace access flow. |
| Publish generated draft revision | Authoring worker | Conditional | Live draft/capability association, active attempt, current base revision and valid output. |
| Publish Understanding | Intake worker | Conditional | Existing actor/organization/event checks, current revision, unlocked Concept, valid source projection. |
| Confirm planner chapters | Authorized event actor | Existing rule | No permission or confirmation is inherited from guest authorship. |
| Confirm client Understanding | Authorized client reviewer | Existing rule | Existing scoped review snapshot/decision; no public-builder equivalent. |
| Expire/delete public content | Retention worker | Conditional | Defined TTL/deletion state; never cascade into copied tenant evidence. |

## 9. Failure Matrix

| Failure | Resulting State | User Feedback | Recovery |
| --- | --- | --- | --- |
| Blank/non-event prompt or oversized input | Input remains editable | Explain what description is needed or limit exceeded. | Correct text; no provider call. |
| Guest session cannot be established | Unsaved input | “We could not save your draft yet.” | Retry; allow copy of local input. Never claim it is saved. |
| Quota/capacity/spend limit reached | Existing draft retained; no new job | Explain temporary limit and retry time when known. | Edit/export existing draft; retry later. |
| Provider unavailable/timeout/invalid output | Attempt failed; prior revision retained | “We couldn't generate the brief. Your description is saved.” | Retry within limits or edit a clearly labeled manual template. |
| One field cannot be validated | Field unknown/needs correction | Identify the field; retain other valid content. | Correct/defer; whole-output schema failures remain failed attempts. |
| Page closed/network interrupted during generation | Server job continues or reaches terminal status | Recover current state on return. | Poll existing attempt; idempotent retry resolves the original request. |
| Save fails or another tab changed revision | Unsaved/conflicted local edits | “Changes aren't saved” or “A newer revision exists.” | Retry/reload and reconcile; export/import cannot quietly use stale text. |
| Cancelled job returns late | Attempt cancelled/superseded | Existing draft remains available. | Start a new explicit attempt; late result is discarded. |
| Draft expired/deleted or guest cookie lost | Inaccessible public draft | Explain expiry or lost browser access without leaking content. | Start again or use previously exported copy; signing in alone cannot recover guest ownership. |
| Event not supported for planning | Valid authored brief; eligibility unsupported | Explain corporate-only planning before sign-in. | Keep editing or export. |
| Ambiguous event classification | Valid draft; eligibility needs clarification | Ask about business purpose/host rather than guessing. | Answer/revise; generation/export remain available. |
| Login/registration/setup interrupted | Draft and continuation retained until expiry | Show authentication/setup error; draft remains separate. | Resume the same draft after success. |
| No eligible workspace or creation permission revoked | Draft retained; no event | Explain required workspace access. | Choose authorized workspace, arrange access, or export. |
| Import loses response | Commit status uncertain to browser | “Checking whether your event was created.” | Resolve conversion receipt with the same idempotency key. |
| Import transaction fails before commit | Draft active; no partial event/source | “Your brief is saved; event creation did not finish.” | Retry the same conversion. |
| Import replay against different revision/workspace | Conflict; original binding preserved | Explain changed selection or existing conversion without exposing unauthorized data. | Resume authorized event or explicitly copy into a new draft. |
| Understanding processing fails after import | Event/source saved; intake failed | Explain that the event exists and source is safe. | Retry/repair through its existing Brief intake; never repeat event creation. |
| Authority/locks/revision change during intake | Existing failed/superseded status | Explain changed permission or newer event state. | Existing authorized recovery path. |
| Export generation fails | Draft still saved | “Download failed. Your brief is unchanged.” | Retry or copy text; no regeneration required. |

## 10. Implementation Plan

Implement in the order below after an explicit implementation request. This is a plan, not application code or release approval.

### 1. Behavioral correctness

- **Problem:** G1/G2/G7; public authorship, planning eligibility and approval are currently easy to conflate.
- **Desired behavior:** implement the journey in section 7; general event authoring with corporate-only handoff; output-first generation; explicit export/import choice; automatic continuation after confirmed operations.
- **Affected implementation:** new feature boundary `client/apps/eventorch-app/src/features/brief-builder/`; public routes outside dashboard/onboarding; existing create-event entry and setup continuation. Record the accepted behavior in a new ADR; update the subsystem inventory without claiming runtime completion.
- **Dependencies:** user-confirmed event scope (resolved); Event Brief v1 and route/navigation decisions in this report.
- **Risk:** changing `/setup` into a public page would mix account setup with authoring and retain hidden event-creation assumptions.
- **Order:** first; settle behavior before UI construction or public API exposure.

### 2. State model

- **Problem:** G4/G5/G11; no pre-event ownership/revision/conversion model.
- **Desired behavior:** separate draft, immutable revisions, generation attempts, eligibility and conversion receipt; one-time conversion, optimistic revision control, resumable status and expiry.
- **Affected implementation:** proposed backend `modules/briefauthoring/{domain,application,infrastructure,interfaces}`; new Flyway migration; shared API contracts for draft/revision/attempt/eligibility. Existing intake source/attempt schemas receive additive provenance support.
- **Dependencies:** step 1; transactional integration with event creation.
- **Risk:** duplicate events, stale AI overwrites, deletion breaking imported evidence, and accidental tenant coupling.
- **Order:** second; database uniqueness/foreign-key/lifecycle rules precede controllers. Do not rewrite applied migrations or relax existing source ownership columns.

### 3. Business rules

- **Problem:** G2/G3/G7/G10; authored facts, suggestions and event capability have no shared contract.
- **Desired behavior:** one Event Brief v1 schema; field origins/dispositions; bounded clarification/refinement; general authoring with independently checked corporate handoff; deterministic generated-source mapping that preserves unknowns/proposals.
- **Affected implementation:** proposed `BriefDraftGenerationService`, authoring AI port, draft validator, planning-eligibility adapter and generated-source mapper. Extend field provenance and relevant typed validation; map to `CorporateEventNormalization` without using its corporate naming as the public format.
- **Dependencies:** step 2; current support policy and `BriefFactCompiler`/publication invariants.
- **Risk:** source-evidence laundering, invented commitments, false precision, silently coercing social events into corporate planning.
- **Order:** third; domain rules must be enforced before exposing generation/import.

### 4. Permissions

- **Problem:** G6/G8/G9; guest ownership and account authority need a deliberate boundary.
- **Desired behavior:** capability-scoped draft access, cookie/CSRF protection, server-enforced quotas, no public event creation, safe return/resume, destination consent, and active permission rechecks.
- **Affected implementation:** public draft controller authorization; same-origin Next draft route handlers; public HTTP client; `SecurityConfiguration` integration; import application service; auth mutations/setup continuation. Apply ownership checks even under the existing permit-all public namespace.
- **Dependencies:** steps 2–3; guest retention and budget defaults.
- **Risk:** unauthorized draft reads, cross-organization import, CSRF, leaked capabilities, unwanted login redirects and public AI cost abuse.
- **Order:** fourth; required before making the public endpoints reachable.

### 5. API/backend

- **Problem:** G4/G5/G11; authoring and conversion need durable APIs without duplicating the existing intake engine.
- **Desired behavior:** async bounded generation, exact-revision editing/export, atomic import, structured generated-source intake, shared publication and recovery.
- **Affected implementation:** new brief-authoring module and worker; an intake-owned `ImportGeneratedBriefService` using an authoring application port for claim/snapshot access; additive source/contracts changes; generated-source branch in `BriefAttemptProcessor`; existing event creation/Understanding publication. Keep provider work outside transactions. Use the existing PostgreSQL lease pattern; allocate public workload separately instead of adding a broker by default.
- **Dependencies:** steps 2–4; coordinated client/server contract changes.
- **Risk:** publishing to a stale revision, starving tenant jobs, duplicate receipts, incomplete source copies, or treating internal service calls as covered by controller-only authorization.
- **Order:** fifth; complete backend behavior before wiring the public journey.

**Proposed API contract** (names are new; none is claimed to exist):

| Operation | Backend route | Result and guard |
| --- | --- | --- |
| Establish guest session | `POST /api/v1/public/brief-draft-sessions` | Bounded bootstrap; capability delivered through the same-origin HttpOnly cookie before generation. |
| Begin draft and generation | `POST /api/v1/public/brief-drafts` | 202 with draft/attempt; scoped capability; idempotency and limits. |
| Resume draft | `GET /api/v1/public/brief-drafts/{id}` | Owned current revision, save/attempt/eligibility/expiry state; no tenant data. |
| Save author edits | `PATCH /api/v1/public/brief-drafts/{id}` | Expected revision required; new saved revision; eligibility recalculated if relevant content changes. |
| Generate/refine | `POST /api/v1/public/brief-drafts/{id}/generations` | 202; base revision + instruction + idempotency key; one active job. |
| Read/cancel generation | `GET /.../{id}/generations/{attemptId}` and `POST /.../{id}/generations/{attemptId}/cancel` | Draft ownership; durable status; cancellation prevents publication. |
| Export revision | `GET /api/v1/public/brief-drafts/{id}/export?revision=...&format=...` | Owned saved revision; bounded renderer; retain provenance/caveats; no regeneration. |
| Delete draft | `DELETE /api/v1/public/brief-drafts/{id}` | Revoke access/jobs; idempotent deletion; defined cleanup. |
| Import to Eventorch | `POST /api/v1/brief-draft-imports` | Authenticated organization + guest ownership, accepted revision and idempotency key; atomic event/source/attempt/conversion receipt; 202. |
| Resolve uncertain import | `GET /api/v1/brief-draft-imports/{draftId}` | Authenticated authorized conversion owner/workspace only; return existing receipt or absence. |

All mutations are idempotent or revision-guarded as appropriate. Reusing a request key with different content/target conflicts. Response errors use stable codes and recoverable actions, never provider response fragments. The BFF forwards credentials securely; it is not the source of authorization truth.

For export, reuse lower-level rendering capability behind an appropriate application port. Current PDF/DOCX renderers are package-private and live beside event-specific export services; expose/extract a genuinely shared renderer for section models rather than invoking `BriefUnderstandingExportService` with a fake event or duplicating rendering code. Keep authoring and Understanding model builders separate.

### 6. UI

- **Problem:** G1/G6/G10/G11; no public composition-to-document journey or preserved onboarding handoff.
- **Desired behavior:** screenshot-inspired composer → editable brief → targeted refinement/export → supported planning continuation. Every reachable state uses the shared compositions described above.
- **Affected implementation:** Brief Builder feature components/services/hooks; shared API contracts; reusable prompt composition only if needed; shared form/notice/action/document components; login/register links and mutation continuation; setup consumes pending import instead of requiring another brief. Event document presentation belongs in the product document package when reused across applications, not in product-neutral UI foundations.
- **Dependencies:** steps 1–5; eligibility and durable status contracts.
- **Risk:** a visually convincing chat that loses the authored artifact, duplicated UI primitives, mobile overflow, or approval-looking controls that bypass review meaning.
- **Order:** sixth; implement initial, generating, editing, conflict, unsupported, unauthenticated continuation, denied, expired and recovery states together.

### 7. Feedback/errors

- **Problem:** G5/G6/G8/G9; different failure boundaries require different recovery behavior.
- **Desired behavior:** the failure matrix, explicit save status/expiry, truthful progress, retry by existing IDs, and automatic routing only after committed success.
- **Affected implementation:** error contract, guest HTTP adapter, generation/import status hooks, existing intake feedback, shared notices/loading controls, content-free metrics and cleanup jobs.
- **Dependencies:** steps 4–6; provider cost/usage instrumentation.
- **Risk:** “saved” claims before persistence, duplicate provider spend after reconnect, a failed import creating a second event, or a guest expiry triggering login loops.
- **Order:** seventh, integrated with each prior slice rather than deferred to a cosmetic final pass.

### 8. Cleanup/refactoring

- **Problem:** G2/G10; naming, templates and orchestration can drift as the new layer is added.
- **Desired behavior:** clearly distinguish Brief Builder, brief intake and Brief Understanding; one authoring schema/rendering contract and an explicit Understanding adapter; reuse common providers/renderers/UI without a general-purpose workflow framework.
- **Affected implementation:** entry copy, source-history labels, generated-source exhaustive switches, export/schema documentation, ADR/inventory references and obsolete duplicate orchestration introduced during implementation.
- **Dependencies:** complete new path and all existing intake consumers; preserve ongoing unrelated changes.
- **Risk:** deleting existing upload/manual creation paths or making a second UI component that only forwards primitive props.
- **Order:** eighth; remove only code actually superseded by this work. Do not broaden into an application-wide cleanup.

## 11. Verification Boundary

Completed: read the requested skill, repository guidance/manifests, relevant ADRs and current source; traced public/auth route boundaries, creation and submission, persistence/worker/publication, source validation, client review, and shared UI/export ownership. Reviewed this document against the chosen event-type scope and the required behavioral model.

Document checks: all 37 local evidence-link targets exist and their referenced line numbers are within the files; the required 12 report sections and both 12-part behavioral models are present; the document whitespace check reports no issues. These are document/static-source checks, not application verification.

Not performed: application-code changes, builds/typechecks, automated tests, browser inspection/automation, manual application exercise, API calls, provider calls, migrations, live database inspection or deployment. No claim is made that the proposed flow currently works or that existing runtime behavior matches all static branches.

The `subsystem-review` skill assigns manual runtime verification to the developer and prohibits exercising the application during this review. This document deliberately contains no test cases or test plan. The user's prior working-tree changes remain outside this deliverable.

## 12. Open Questions

**Resolved by the user:** generate any event brief; continue into Eventorch planning for supported corporate events only. Social-event planning expansion is not included.

**Recommended defaults for implementation, not yet implemented:**

1. Name the layer **Brief Builder**, with “Describe your event” as the initial task heading.
2. Start at `/brief-builder`; keep the current root destination until a broader public landing-page decision is made.
3. Offer document editing, copy, DOCX/PDF export and refinement without an account; keep public attachments and collaborative links out of the first release.
4. Use a seven-day same-browser guest draft lifetime and the configurable cost/input limits above. Final quotas and cleanup/backup retention should be chosen using deployment capacity and provider costs; those were not measured in this review.
5. Import the structured saved revision, preserving provenance, through the existing publication/review boundary; retain the authenticated upload route for existing briefs.
6. Preserve authenticated workspace creation and existing planner/client approval. The public layer does not send review invitations or grant event access.

No further product answer is required to understand the recommended workflow. Implementation can follow this document once requested; infrastructure-specific limits and retention settings remain explicit configuration decisions rather than implied guarantees.
