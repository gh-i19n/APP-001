# Subsystem Review: Event Brief and Understanding

## 1. Executive Summary

The Brief subsystem turns a client's source document into a structured interpretation that planners correct, confirm, and send for client review. At the start of this review it was implemented, but the planner page combined source management, document review, confirmation, and client sharing in a narrow, long stack. Its four visible chapters were reported as five checks, a positive “review completed” notice appeared before planner review, a bulk confirmation action bypassed the reading flow, and existing section edit forms had no visible controls. The selected planner experience and its brief API access guards have been refactored. Runtime behavior and visual results remain unverified.

## 2. Scope

Included: `/events/{eventId}/concept/brief`, its embedded understanding, source history, planner chapter review, source evidence, client review handoff status, and the brief endpoints those actions call. Excluded: the AI extraction algorithm, email delivery infrastructure, Concept approval, and the separate client review decision page. Related subsystems: event authorization, Concept baseline locking, planning issues, and the client portal.

## 3. Current Behavioral Model

### Purpose

At review start, the page owned source intake, reading the interpreted brief, planner confirmation, and initiating client review. It did not own the final client decision or Concept approval.

### Actors

Planner uploads and edits when authorized; an approver confirms chapters and sends review; analysis services interpret the source; the client responds through a scoped portal link. A read-only event viewer may inspect the brief.

### Entry

Planner entry: Concept sidebar Brief route, upload dialog, source history tab, and a compatibility understanding route (`brief-view.tsx`, `understanding-view.tsx`). API entry: `BriefController`, `CorporateEventPlanController`. Client entry: `/client/[token]/reviews/brief-understanding/[reviewToken]`.

### Journey

Source upload → analysis → draft understanding → edit/resolve issues → confirm five backend checks → send to client → pending, confirmed, or changes requested. The old page exposed all stages together and required a long scroll across the interpreted document.

### Actions

Upload/replace source, inspect source versions, acknowledge assumptions, dismiss intra-document contradictions, confirm/unconfirm chapters, confirm all chapters, export, and send review. Section edit forms existed but their edit controls were commented out, so they were not reachable from the page. The client can confirm or request changes through the portal. The visible bulk confirmation action allowed skipping individual chapter reading.

### States

UI: loading, empty, populated, mutation pending, and error. Understanding: `DRAFT`, `UNDER_REVIEW`, `CHANGES_REQUESTED`, `CONFIRMED`. Analysis: pending, complete, failed. Client recipients: pending, approved, changes requested, expired. Access: authorized editor, approver, viewer, forbidden.

### Transitions

Upload creates/replaces the draft; section edit can invalidate confirmation; chapter confirmation writes a backend chapter ID; all five checks permit client review; client response changes understanding status. The fifth check (questions/contradictions) was auto-confirmed when clear by `UnderstandingActionCard`.

### Feedback

The old panel showed a 1/5 count while only four chapters were visible and displayed “Brief review completed” for clear questions even when chapters were unconfirmed. Source-trail controls repeated before each section. `BriefUnderstandingReviewPanel` displayed a disabled share action and a bulk-confirm CTA before the document.

### Rules

`BriefUnderstandingService` stores chapter confirmations and requires an editable Concept baseline. `BriefUnderstandingReviewService.createAndSend` requires every backend chapter confirmed. The review email snapshots the draft. The event role policy distinguishes `EDIT_CONCEPT`, `EDIT_PLAN`, and `APPROVE_PLAN`.

### Permissions

The UI guarded client sharing. Before correction, `BriefController.submitBrief` and the two brief understanding reads lacked explicit route-level event permission annotations, even though other related endpoints had them. Event lookup was tenant scoped but alone did not enforce the event role.

### Failure Paths

Upload and analysis can fail; the source may be saved while analysis fails. A failed understanding or source query needs retry. Failed chapter confirmation previously had no local recovery feedback. The auto fifth-check effect could retry after rerender. Email delivery has external side effects outside this page's scope.

### Exit

The planner can leave, close upload, switch to sources, or send the brief and wait. Client approval or requested changes returns a status to the planner. Existing draft and source versions persist when navigating away.

## 4. State Transition Map

| Current state | Trigger | Next state | Guard or recovery |
| --- | --- | --- | --- |
| No source | Authorized upload | Analysis pending, then draft or failure | Event edit authority and unlocked Concept; keep source/error context on failure |
| Draft chapter open | Confirm chapter | Chapter confirmed; next unconfirmed chapter opens | `APPROVE_PLAN`; failed write stays on current chapter |
| Clear questions | Automatic questions check | Fifth backend check confirmed | Retry control if the write fails |
| All five checks confirmed | Send review | `UNDER_REVIEW` | Backend validates all five checks and recipients |
| `UNDER_REVIEW` | Client decision | `CONFIRMED` or `CHANGES_REQUESTED` | Scoped client token |
| Confirmed chapter | Reopen for changes | Unconfirmed | `APPROVE_PLAN` and editable baseline |

## 5. Workflow Map

Planner opens Brief → reviews the first unfinished chapter → reads each section and optional source evidence → corrects content or resolves a question → confirms at the end of the chapter → continues automatically to the next unfinished chapter → sends the ready brief to client contacts → sees pending or requested-change feedback. Sources remain in a separate tab; export remains available from the document menu.

## 6. Gap Analysis

| ID | Category | Problem | Evidence | Impact |
| --- | --- | --- | --- | --- |
| G1 | Inconsistent | Five-check progress described four visible chapters. | `brief-understanding-document.tsx`, `UnderstandingActionCard` | Planner cannot map progress to work. |
| G2 | Duplicated | Event facts, client share status, source details, and chapter content competed above the document. | `brief-view.tsx`, `brief-status-panel.tsx`, supplied screenshots | Main task was buried. |
| G3 | Fragile | Clear questions auto-check could retry repeatedly after a failed write. | `understanding-action-card.tsx` effect and mutation callback | Repeated requests without clear recovery. |
| G4 | Missing | Chapter completion had no explicit error feedback or useful continuation. | `brief-understanding-document.tsx` | Planner could miss failure or manually find the next chapter. |
| G5 | Unsafe | Upload and brief reads lacked explicit event role guards. | `BriefController`, `CorporateEventPlanController` | Authorized tenant members could cross event-role boundaries. |
| G6 | Missing | A failed event snapshot could appear as an empty brief. | `understanding-view.tsx` query branches | Misleading recovery path. |
| G7 | Duplicated | Many individual cards and field separators made long extracted content difficult to scan. | `section-understanding-card.tsx`, `understanding-field-list.tsx`, supplied screenshots | High reading and scrolling effort. |
| G8 | Fragile | Client review status loading/error could expose a premature share action. | `BriefUnderstandingReviewPanel` | Possible repeated send attempt without status clarity. |
| G9 | Dead / Unused | Four section edit forms existed but their common edit, save, and cancel controls were commented out. | `editor-shell.tsx`, `uob-section-editors.tsx` | Planners could not correct those fields from the brief. |

## 7. Corrected Behavioral Model

### Purpose

The planner page is a reading and decision workspace for one brief; source versions and client handoff are available when relevant.

### Actors

Event viewers read, concept editors upload and correct, approvers confirm/send, the analysis service produces the draft, and clients respond through the existing portal.

### Entry

The same routes and APIs remain. The planner route opens the first unfinished chapter. Deep links retain the event workspace. The client portal retains its document route.

### Journey

Read one wide chapter at a time, with a four-chapter navigator. Confirm at the end; on success the next unfinished chapter opens. When all backend checks finish, the ready client action appears and the page moves to it. A revisit to a ready brief shows the client action before reading detail.

### Actions

Upload is shown to authorized editors while Concept is editable. Event identity, objectives, audience, and scope expose their existing inline correction forms with save, cancel, and failure feedback. Other sections remain read-only on this page and can be revised by uploading corrected source material. Each chapter offers confirm or reopen for changes. Source evidence is disclosed after the related section. Sharing is available only after all five backend checks; bulk confirmation is removed from the planner UI. Export and source history remain available.

### States

The visible progress counts only the four chapters the planner reviews. The fifth questions check remains a backend prerequisite; clear questions are handled automatically with a visible retry if saving fails. Client pending, confirmed, and requested-change states remain distinct from chapter review progress.

### Transitions

A successful chapter confirmation opens the next unfinished chapter; failure leaves the current chapter open with feedback. A complete draft reveals client sharing; send success leaves the planner in the waiting state. Requested changes stay visible before the chapter reader. No failed or partial action advances the planner.

### Feedback

Short labels describe planner actions. Query failures show retry instead of empty content. Section evidence is readable on demand. Client review status loads before a share action appears, and failure offers retry.

### Rules

The backend still requires all five chapter IDs and an editable baseline before sharing. The UI does not treat a clear-questions check as proof that all chapter review is complete. Source versions and approved snapshots remain preserved.

### Permissions

Upload uses `EDIT_CONCEPT` at the UI and route; the controller checks Concept editability before analysis. Understanding and review-status reads require plan `READ`. Chapter confirmation and client sharing remain `APPROVE_PLAN`; draft edits remain `EDIT_PLAN` server-side. Client decisions remain token scoped.

### Failure Paths

Failed snapshot/source/review-status reads retain retry. Failed chapter or issue writes remain in context with error feedback. A failed automatic questions check stops automatic retries and provides a manual retry. Backend guards continue to reject stale/locked or unauthorized mutations.

### Exit

Planners may navigate away without losing persisted source or draft data. Client send starts a waiting state; client response returns the next decision. The portal route and export format are unchanged.

## 8. Permission Matrix

| Capability | Actor | Allowed | Conditions |
| --- | --- | --- | --- |
| Read brief and sources | Event viewer | Yes | Event/plan `READ` and tenant scope |
| Upload source | Concept editor | Yes | `EDIT_CONCEPT`, editable baseline |
| Edit interpretation or resolve issues | Plan editor | Yes | `EDIT_PLAN`, editable baseline |
| Confirm/reopen chapter | Plan approver | Yes | `APPROVE_PLAN`, editable baseline |
| Send client review | Plan approver | Yes | `APPROVE_PLAN`, five checks confirmed, valid recipients |
| Decide client review | Client token holder | Yes | Valid pending scoped token |

## 9. Failure Matrix

| Failure | Resulting State | User Feedback | Recovery |
| --- | --- | --- | --- |
| Event or source query fails | Content unavailable | Explicit load failure | Retry query |
| Upload/analysis fails | Source or draft may persist according to service result | Upload error | Retain context and retry or inspect sources |
| Chapter write fails | Current chapter remains open | Error feedback | Retry action |
| Automatic questions check fails | Share stays unavailable | Inline warning | Retry check |
| Review-status query fails | Share action withheld | Status warning | Retry status query |
| Client send fails | Current review step remains | Existing share-flow error | Retry after checking recipient/status |
| Forbidden or locked mutation | No authorized transition | Action hidden or backend error | Authorized planner or reopen Concept |

## 10. Implementation Plan

| Order | Area | Problem and desired behavior | Affected implementation and dependency | Risk / status |
| --- | --- | --- | --- | --- |
| 1 | Behavioral correctness | Make each chapter a deliberate read → confirm → continue flow. | `BriefUnderstandingDocument`, confirmation hook | Implemented; manual check pending. |
| 2 | State model | Separate four visible chapters from the automatic questions check. | `BriefUnderstandingMeta`, `UnderstandingActionCard`; five-ID backend rule retained | Implemented; manual check pending. |
| 3 | Business rules | Keep sharing gated by five backend checks and locked baselines. | `BriefUnderstandingService`, review service, planner UI | Preserved; no rule change. |
| 4 | Permissions | Match upload and brief reads to event roles. | `BriefController`, `CorporateEventPlanController`, `EventActionGuard` | Implemented; backend compilation passed. |
| 5 | API/backend | Reject locked upload before analysis starts. | `BriefController`, `ConceptBaselineService` | Implemented; backend compilation passed. |
| 6 | UI | Use a wide single-chapter reader, flatten repeated cards, and restore the existing section edit controls. | Brief view, document, section presenters, `EditorShell`, shared UI components | Implemented; visual manual check pending. |
| 7 | Feedback/errors | Retry failed reads/checks and withhold premature sharing. | Understanding view, source tab, action card, review panel | Implemented; runtime behavior unverified. |
| 8 | Cleanup/refactoring | Keep source history and evidence secondary; record inventory status. | Brief page body, provenance disclosure, system inventory | Implemented; manual check pending. |

## 11. Verification Boundary

No automated tests, manual tests, or browser validation were performed because the developer will test manually. Static checks: focused frontend ESLint passed; `git diff --check` passed; backend `./gradlew compileJava --offline` passed. Frontend typecheck still fails on pre-existing errors in collaboration test sources, control-centre view, coordination test data, and stage-gate view; it reported no error in the changed brief files. Visual appearance, runtime interactions, network responses, and console state remain unverified.

## 12. Open Questions

The selected page refactor does not change partial external email delivery semantics if a review send fails after one recipient has already received mail. That belongs to separate delivery reliability work. Direct editing still covers only event identity, objectives, audience, and scope; a broader structured editor for every extracted section would require a separate field-level contract. Manual validation of the new layout and transitions remains with the developer.
