# Subsystem Review: Event Brief chapters 3 and 4

## 1. Executive Summary

The brief reader lets a planner check the event's scope and delivery constraints before confirming them. Chapters 3 and 4 worked, but their generic renderer left lists and facts loose on the page while chapters 1 and 2 used coherent cards and subtle fact groups. The presentation has been aligned without changing the brief's data, confirmation rules, or navigation. Runtime and visual results remain unverified.

## 2. Scope

Included: the planner presentation of Scope and requirements and Delivery and constraints, including their generic sections and budget. Excluded: extraction, field editing, chapter confirmation rules, and client review decisions. Related surfaces: chapters 1 and 2 as the visual reference, and the client review portal, which reuses the brief document component.

## 3. Current Behavioral Model

### Purpose

Show the interpreted work, budget, and constraints for planner review.

### Actors

An authorized planner reads and confirms chapters; the client can read the same brief document in the review portal. Extraction supplies the content.

### Entry

The Concept Brief route opens the chapter reader; chapter navigation selects either chapter. The client portal enters through its scoped review link.

### Journey

Select chapter → read sections and optional sources → edit scope if authorized → confirm or reopen the chapter → continue to the next unfinished chapter. Empty or failed brief retrieval is handled by the parent view.

### Actions

Chapter navigation, scope editing, source disclosure, and chapter confirm/reopen. Section rendering itself has no mutation.

### States

The document can be loading, unavailable, draft, under review, changes requested, or client confirmed. Each chapter is confirmed or unconfirmed; an extracted section can be populated or uncaptured.

### Transitions

Selecting a chapter changes only the visible chapter. A successful confirmation persists a chapter ID and opens the next unfinished chapter. Failure keeps the current chapter and reports an error.

### Feedback

Chapter state appears in navigation and progress. The generic content showed bare two-column text and one bordered checklist, unlike the contained presentation in chapters 1 and 2. The budget appeared as separate status, currency, total, and notes fields; a false requirement had only a muted icon.

### Rules

The backend owns chapter confirmation and requires an editable Concept. The UI must present extracted values faithfully, including false and missing values.

### Permissions

Event access controls reading, `EDIT_PLAN` controls supported edits, and `APPROVE_PLAN` controls chapter confirmation. This presentation change adds no action or permission.

### Failure Paths

Missing section content says it was not captured. Parent queries provide retry on load failure. Existing edit and confirmation feedback remains in place.

### Exit

The planner selects another chapter, navigates away with saved state intact, or confirms the chapter and continues. The client exits through the existing review journey.

## 4. State Transition Map

| Current state | Trigger | Next state | Guard or recovery |
| --- | --- | --- | --- |
| Chapter not selected | Select chapter 3 or 4 | Selected chapter visible | Read access; no data write |
| Unconfirmed chapter | Confirm | Confirmed, next unfinished chapter | Approval authority and editable Concept; error keeps current chapter |
| Confirmed chapter | Reopen | Unconfirmed | Approval authority and editable Concept |
| Section uncaptured | Read | “Not captured in the brief” | Source revision remains available through the parent page |

## 5. Workflow Map

Planner chooses Scope or Delivery → scans one section at a time within the same visual frame used in earlier chapters → checks source evidence if needed → confirms the chapter. Budget leads with its amount and VAT treatment; lists preserve their original order.

## 6. Gap Analysis

| ID | Category | Problem | Evidence | Impact |
| --- | --- | --- | --- | --- |
| G1 | Inconsistent | Chapters 3 and 4 lacked the outer subject cards used in chapters 1 and 2. | Supplied screenshots; `section-understanding-card.tsx` | Sections felt disconnected and harder to scan. |
| G2 | Inconsistent | Ordered programme items were bare numbered text while comparable lists in chapter 1 used subtle tiles. | Supplied screenshots; generic list renderer | Long session lists had weak visual grouping. |
| G3 | Ambiguous | A false checklist value relied on a muted icon alone. | `RequirementRow` | “Not required” and “not provided” were hard to distinguish. |
| G4 | Inconsistent | Budget amount, currency, VAT, and notes did not read as one budget summary. | Supplied screenshot; generic budget rendering | The main financial figure lacked priority and currency context. |

## 7. Corrected Behavioral Model

### Purpose

Keep the same planner review task while making scope and constraints as readable as the first two chapters.

### Actors

Planner and client retain their existing read and action rights.

### Entry

The same Brief and client review routes render the updated presentation.

### Journey

Select → scan contained sections → inspect optional evidence → edit supported fields if needed → confirm or reopen. No step or navigation has been added.

### Actions

All existing actions remain; section cards and budget summary are read-only presentations.

### States

Existing document and chapter states remain. A missing amount says “Not captured”; VAT explicitly says included or not included when known.

### Transitions

No transition changes. Ordered sessions keep their source order and visible position.

### Feedback

Every populated section has one card, subtle internal groups, clear list labels, and readable facts. False requirements include words such as “Not required” or “Not provided.”

### Rules

No extraction, budget, or approval rule changes. Currency formatting is used only when the brief supplies a usable amount and currency code.

### Permissions

No permission changes; the existing editor and chapter controls stay with their current guards.

### Failure Paths

Empty and query-error handling remains with the existing document and parent view. Unknown extra budget fields still pass through the shared field list.

### Exit

The planner continues through the existing chapter flow; the client retains the same review outcome.

## 8. Permission Matrix

| Capability | Actor | Allowed | Conditions |
| --- | --- | --- | --- |
| Read sections | Event viewer or scoped client | Yes | Existing event or review-token access |
| Edit scope | Authorized planner | Yes | Existing edit guard and unlocked Concept |
| Confirm chapter | Authorized approver | Yes | Existing approval guard and unlocked Concept |

## 9. Failure Matrix

| Failure | Resulting state | User feedback | Recovery |
| --- | --- | --- | --- |
| Section not captured | Empty section | “Not captured in the brief” | Add revised source through parent page |
| Brief retrieval fails | Content unavailable | Existing load error | Existing retry |
| Edit or confirmation fails | Current chapter stays | Existing action error | Correct or retry the action |

## 10. Implementation Plan

| Order | Area | Problem and desired behavior | Implementation and dependency | Risk / status |
| --- | --- | --- | --- | --- |
| 1 | Behavioral correctness | Preserve list order and all source values. | Generic renderer and brief document | Preserved; manual check pending. |
| 2 | State model | Preserve confirmed, unconfirmed, and uncaptured meanings. | Existing chapter state; empty content | Preserved. |
| 3 | Business rules | Keep budget and approval semantics unchanged. | Existing services and API | Preserved. |
| 4 | Permissions | Keep editor and approver guards. | Existing brief document | Preserved. |
| 5 | API/backend | No change required for a presentation repair. | Existing normalization response | Not applicable. |
| 6 | UI | Match the first two chapters' card, fill, spacing, and text hierarchy. | Generic section renderer; focused budget view | Implemented; visual manual check pending. |
| 7 | Feedback/errors | Make absent and false values explicit. | Requirement rows; budget summary | Implemented; runtime unverified. |
| 8 | Cleanup/refactoring | Reuse the shared card and icon components; record inventory status. | UI package; system inventory | Implemented. |

## 11. Verification Boundary

No automated tests, manual tests, or browser validation were performed because the developer will test manually. Focused ESLint and `git diff --check` passed. The full frontend typecheck still fails in unrelated files and reported no error in the changed brief files. Rendered spacing, mobile behavior, keyboard interaction, console output, and network behavior remain unverified.

## 12. Open Questions

No product-rule decision is needed for this visual repair. The client portal shares these section presentations, so its appearance also awaits the developer's manual review.
