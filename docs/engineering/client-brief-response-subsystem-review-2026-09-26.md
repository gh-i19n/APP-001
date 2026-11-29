# Subsystem Review: Client Brief Response

## 1. Executive Summary

The client reviews a snapshot of the planner's brief through a token link and either confirms it or requests corrections. The flow is implemented across the portal page, public review API, and review service. The response area previously put two choice buttons beside a third, conditional submit button; the apparent confirmation button only selected a choice. The page now opens a short confirmation dialog or a change-request form dialog, then reports success in a feedback alert while leaving the brief in place.

## 2. Scope

Included responsibilities: the client's response to a shared Brief Understanding, its validation, submission, and feedback. Excluded responsibilities: planner chapter confirmation, contact invitation, and editing the brief. Related subsystems: clarification questions, client contact email delivery, planner notifications, and brief version confirmation.

## 3. Current Behavioral Model

### Purpose

Record one client's decision on a shared brief snapshot and notify the planning team.

### Actors

Client: opens a token link, reviews, answers open questions, and submits one decision. Planner: receives the decision and continues brief work. Review service: validates token and decision, stores the response, and publishes notification.

### Entry

`client/[token]/reviews/brief-understanding/[reviewToken]` loads the review with `BriefUnderstandingReviewService.getReview`. The public controller accepts the review token. Missing tokens produce a retrieval error; expired links remain readable but cannot submit.

### Journey

Open link → load snapshot → read brief and clarification questions → choose confirmation or corrections → provide required answers or change description → submit → see recorded outcome. An existing response shows its recorded state instead of another form.

### Actions

The client can choose either response, answer questions, enter a change description, and submit. Choosing a response was previously visually similar to submitting it. Submission calls `POST /api/v1/public/brief-understanding-review/{token}/decision`.

### States

Portal: `loading`, `error`, `expired`, `review`, `done`, plus a local decision, validation error, and `submitting`. Review token: `PENDING`, `APPROVED`, or `CHANGES_REQUESTED`.

### Transitions

`PENDING → APPROVED` after a valid confirmation and resolved clarification questions. `PENDING → CHANGES_REQUESTED` after a nonblank comment. Either recorded decision rejects a later submission. Expiration also blocks submission.

### Feedback

Before correction, choosing a decision revealed a generic “Submit response” action among adjacent buttons. A recorded change request used warning styling despite being a successful client response. The portal now shows one outcome-specific send action and a distinct recorded message.

### Rules

The service requires a pending, unexpired token and a recognized decision. Changes require a nonblank comment; confirmation requires open clarification questions to be resolved. `BriefUnderstandingReviewService.submitDecision` enforces these rules server-side.

### Permissions

The public route is scoped by an opaque review token. A valid token grants read access to that snapshot; a pending, unexpired token grants one decision. The service rejects missing, wrong-type, expired, or already-decided tokens.

### Failure Paths

Retrieval failure shows a link error; expiration shows an expired-link message. Validation retains the selected decision and entered text. A submission error leaves the form available. The corrected page re-reads review status before describing an uncertain result.

### Exit

On success, the client sees their own recorded outcome; the planner receives a notification. The client may also leave before submitting, with no response persisted. An expired or invalid link requires planner follow-up.

## 4. State Transition Map

| Current state | Trigger | Next state | Feedback |
| --- | --- | --- | --- |
| Loading | Valid review fetched | Pending or recorded review | Brief and applicable response state |
| Loading | Missing/invalid/expired link | Error or expired | Link guidance |
| Pending | Choose response | Confirmation or change-request dialog | Relevant prompt or form |
| Dialog open | Invalid required input | Dialog with error | Field or question feedback; input retained |
| Dialog open | Valid submission | Recorded review with feedback alert | Outcome-specific confirmation without replacing the page |
| Submitting | Uncertain response | Re-read token | Recorded outcome if present; otherwise recoverable message |

## 5. Workflow Map

Client link → brief snapshot and questions → response choice → confirmation or form dialog → send → review service validates token and answers → token decision persisted → planner notified → feedback alert → client returns to the same brief with recorded status.

## 6. Gap Analysis

| ID | Category | Problem | Evidence | Impact |
|----|----------|---------|----------|--------|
| CBR-1 | Ambiguous | A choice looked like the final action, while a generic submit button appeared afterward. | Portal brief review page, former response button group | Client could mistake selection for submission. |
| CBR-2 | Inconsistent | A successful change request used warning feedback. | Portal brief review page, recorded-state notice and done card | The client could read success as a problem. |
| CBR-3 | Fragile | A failed POST could leave receipt of the decision uncertain. | Portal brief review page, former submit catch | Retrying could be confusing after a server-side success. |
| CBR-4 | Ambiguous | Initial network failure and invalid link share one retrieval message. | Portal brief review page, initial fetch catch | A temporary outage can look like a bad link; outside this response-area change. |

## 7. Corrected Behavioral Model

### Purpose

Let a client make one informed response to the brief and know whether it was recorded.

### Actors

Client chooses and sends; review service validates and records; planner receives the result. Actor permissions remain unchanged.

### Entry

The same token route loads the same brief snapshot. No new entry point is added.

### Journey

Read → choose one of two clearly described responses → confirm in an alert dialog or enter corrections in a form dialog → send → see a feedback alert → dismiss it to continue reading the same brief.

### Actions

Choice buttons open dialogs and do not submit. “Send confirmation” and “Send change request” are the only final actions. Cancel or Escape closes the dialog; reopening the change request preserves draft text while clearing stale errors.

### States

Existing domain states remain. The portal uses `review` for both pending and recorded briefs; open decision dialog, submitting, validation error, and feedback alert are separate UI states. The former `done` page state is removed.

### Transitions

Opening a dialog only changes local UI. Submission remains guarded against duplicate clicks. After an uncertain POST, a fresh GET determines whether the token has a recorded decision.

### Feedback

The form uses a labeled required textarea, an announced error, progress wording, and specific success text. A feedback alert announces the recorded decision; the brief remains visible afterward with its persistent status notice at the top right of the page header (stacked below the title on narrower screens).

### Rules

The backend rules remain authoritative. The page prompts for answers before confirmation and validates required change text before sending.

### Permissions

No permission change. Token validity and one-decision enforcement stay on the server.

### Failure Paths

Validation retains input. On submission failure, the portal fetches current token status: matching recorded outcome shows success; an expired link shows expiration; otherwise the response remains available with recovery guidance.

### Exit

A successful response opens a feedback alert over the same brief. Dismissing it leaves the recorded review visible and readable; no page replacement interrupts the client.

## 8. Permission Matrix

| Capability | Actor | Allowed | Conditions |
|------------|-------|---------|------------|
| Read review snapshot | Client with token | Yes | Existing token of the brief-review type |
| Submit confirmation | Client with token | Yes | Pending, unexpired token; clarification questions resolved |
| Request changes | Client with token | Yes | Pending, unexpired token; nonblank explanation |
| Submit again | Client with token | No | Server rejects a decided token |
| Receive result | Planner | Yes | Service notification after recorded decision |

## 9. Failure Matrix

| Failure | Resulting State | User Feedback | Recovery |
|---------|-----------------|---------------|----------|
| Missing or invalid link | Error | Link not found | Ask planner for a link |
| Expired link | Expired | Link expired | Ask planner for a new request |
| Missing change description | Change-request dialog | Required-field error | Enter description and resend |
| Unanswered clarification | Confirmation dialog | Validation error | Close dialog, answer question, and reopen |
| Failed or uncertain submission | Open dialog or recorded | Reconciled status, or uncertainty message | Check link status before retrying |
| Concurrent decision | Recorded review | Existing response notice | Review recorded result |

## 10. Implementation Plan

1. **Behavioral correctness:** Separate selection from submission. Desired: one final action for the chosen outcome. Affected: portal brief review page. Dependency: existing review POST. Risk: low. Implemented first.
2. **State model:** Preserve pending/recorded/expired domain states while tracking the open decision dialog and feedback alert separately; remove the replacement `done` page. Affected: portal page local state. Dependency: token status GET. Risk: low. Implemented.
3. **Business rules:** Keep required comments and clarification answers. Affected: portal validation and existing review service. Dependency: issue schema. Risk: low; server rules unchanged.
4. **Permissions:** Keep token-scoped read and one-time decision. Affected: existing controller/service. Dependency: token repository. Risk: none from UI change; no permission mutation.
5. **API/backend:** Re-read token status after a failed POST. Affected: portal page; existing GET endpoint. Dependency: available review service. Risk: low. Implemented after response layout.
6. **UI:** Give confirmation a subtle success surface and stronger type, while change requests remain a quieter choice with a warning accent. Keep both borderless; open a shared confirmation dialog or a form dialog instead of adding inline panels. Affected: portal page and shared button/textarea/dialog usage. Dependency: design tokens. Risk: responsive fit. Implemented.
7. **Feedback/errors:** Use specific send and recorded labels, accessible validation, uncertainty guidance, and a feedback alert over the existing brief. Place the persistent recorded notice in the page header. Refresh the review after success and retain a local status fallback if that refresh fails. Affected: portal page. Dependency: current submission response and review GET. Risk: low. Implemented.
8. **Cleanup/refactoring:** Keep this change local to the review route; do not alter the planner brief or shared components. Risk: low. Completed.

## 11. Verification Boundary

This review used repository and diff inspection plus portal ESLint, TypeScript typecheck, and `git diff --check`. No automated tests, manual tests, or browser validation were performed because the developer will test manually. Runtime, visual, console, and network behavior remain unverified by this review.

## 12. Open Questions

Should the public review show that other recipients in the same batch are still pending? The current public review DTO provides only this recipient's token status, so the page deliberately says “your confirmation” rather than claiming the entire brief is approved. This does not block the response-area change.
