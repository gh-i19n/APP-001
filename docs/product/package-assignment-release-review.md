# Subsystem Review: Package Assignment Release

## 1. Executive Summary

This subsystem turns package plans into work for an event team. Package planning and assignment already exist, but a newly assigned task enters My Work and sends an actionable alert before the Lead Planner confirms the package. My Work also presents every package-team membership as a current responsibility. The correction is to retain proposed owners in the draft, let the Package Lead prepare it, and release delivery assignments when the package reaches `READY` (Approved for the plan). This review is based on source inspection; runtime behavior remains unverified.

## 2. Scope

Included responsibilities: package task and team assignment visibility in event and organization My Work, task/output/service assignment alerts, package approval handoff, and task update authority while approval is pending.

Excluded responsibilities: RFP and supplier awards, deliverable acceptance, event-wide Coordination approval, and general ad hoc or Concept work.

Related subsystems: package preparation and approval, event roles, package-team membership, notification preferences, and Control. They retain their own state and authorization rules.

## 3. Current Behavioral Model

### Purpose

Package planning records the team and work needed to deliver an outcome. My Work collects assigned tasks and package responsibilities across the event.

### Actors

- Lead Planner creates and confirms packages; Package Lead (active `ACCOUNTABLE` member) prepares and submits a package; other package members may be `RESPONSIBLE`, `CONTRIBUTOR`, `REVIEWER`, or `OBSERVER` (`EventPermissions.canPackageAction`, `PackageTeamRole`).
- Task assignee receives a `Task` tied to an active package-team membership and may update their task (`PackageDeliveryService.createTask`, `EventPermissions.canUpdateTask`).
- `EventCollaborationService`, `PortfolioWorkService`, and `PackageWorkflowNotificationService` publish work and alerts. Supplier users are outside this subsystem.

### Entry

- Package workspace creates tasks under `POST /api/v1/events/{eventId}/coordination/packages/{packageId}/tasks`; package members and task owners are set during Coordination (`PackageDeliveryController`, `PackageDeliveryService`).
- Event My Work calls `GET /api/v1/events/{eventId}/collaboration/my-work`; organization My Work calls `GET /api/v1/organization/collaboration/my-work` (`CollaborationController`, `OrgCollaborationController`). Event access and tenant context are checked at the controllers.
- Package transition `DRAFT → PLANNED → READY` is managed by `DeliveryPackageCommandService.transition`. A task assignment notification can link back to the package before that transition.
- Missing or revoked event access is denied by controller authorization; missing package data is handled by the package lookup or omitted from My Work.

### Journey

Current path: Lead Planner assigns Package Lead → Package Lead and team define owners, due dates, and tasks → task appears in assignee's My Work and an alert is sent → Package Lead submits → Lead Planner confirms or returns → confirmation alerts package members. A return does not retract the earlier task alert.

Alternative path: package cancelled → My Work excludes its tasks; a finished task in a closed package is also excluded from the package-responsibility section. A user may navigate away; draft records persist.

### Actions

- Create/assign/reassign task: saves a real `Task`; creation and reassignment send `TASK_ASSIGNED` even during draft (`PackageDeliveryService.createTask`, `EventCollaborationService.updateTask`). The shared `PackageDeliveryService.notifyPackageAssignment` also sends coordinator and output-owner alerts during draft.
- Read My Work: lists tasks assigned to the user plus reported ad hoc tasks; only cancelled tasks and tasks in cancelled packages are removed (`EventCollaborationService.listMyWork*`).
- Update task: assignee or delivery authority can change status; package lookup rejects cancelled/closed packages but does not require approval (`EventPermissions.canUpdateTask`, `EventCollaborationService.ensurePackageTaskCanChange`).
- Submit/return/confirm package: guarded lifecycle transitions, readiness checks, feedback and targeted alerts (`DeliveryPackageCommandService.transition`, `PackageSubmissionReadinessEvaluator`, `PackageWorkflowNotificationService`).

### States

- Package: `DRAFT`, `PLANNED`, `READY`, `ACTIVE`, `DELIVERED`, `ACCEPTED`, `CLOSED`, `CANCELLED` (`DeliveryPackageStatus`). `PLANNED` is submitted for review; `READY` is confirmed for the plan.
- Task: `OPEN`, `IN_PROGRESS`, `BLOCKED`, `DONE`, `CANCELLED` (`EventCollaborationService`). Assignment has no separate release state; its actionable state is currently inferred only from task status.
- UI: My Work has loading, error, empty, open, and completed views. Access can be forbidden. A proposed assignment is an implicit, unlabeled state.

### Transitions

- `DRAFT → submit → PLANNED`: requires a complete planning definition, including task owner and due date; notifies reviewer.
- `PLANNED → return with note → DRAFT`: keeps draft tasks and owners; notifies Package Lead.
- `PLANNED → confirm → READY`: locks the planning baseline and notifies package members.
- `DRAFT/PLANNED → assign task → same package state`: saves an assigned task and currently sends an actionable alert.
- `READY → activate → ACTIVE`: requires Coordination completion. Cancellation excludes work from My Work.

### Feedback

The package workflow sends a distinct lead assignment, review, return, and confirmation alert. `TASK_ASSIGNED` uses “Work assigned to you” or “Package task assigned to you” before confirmation. My Work counts those tasks as open work; it does not label them planned. A missing responsibility query has retry feedback in `MyWorkView`.

### Rules

`PackageSubmissionReadinessEvaluator` requires task owners and due dates before submission. `PackageDeliveryService.requireMutablePackage` locks confirmed plan edits. My Work filters cancelled work only. Thus the frontend and backend both present preapproval assignments as executable even though package confirmation remains pending.

### Permissions

`@PreAuthorize` restricts task creation, My Work reading, and task updating. `EventPermissions.canUpdateTask` permits the task's own assignee even while the package is `DRAFT` or `PLANNED`. Package membership narrows access to that package; it does not grant broad event edit authority. My Work data and organization work data are tenant scoped.

### Failure Paths

Invalid owners, stale task versions, missing packages, and forbidden updates fail at service/controller boundaries. Return for changes preserves draft records. A failed notification should not convert a draft assignment into approved work. If package or authorization data cannot load, the UI has an error/retry path; exact runtime behavior is unverified. No background job controls assignment release.

### Exit

Approval hands the package to delivery; return hands it to the Package Lead; cancellation removes it from active queues; navigation away preserves draft data. Session expiry or lost access ends the visible journey without deleting records.

## 4. State Transition Map

| Package state | Trigger and actor | Next state | Assignment effect |
| --- | --- | --- | --- |
| `DRAFT` | Define task/owner, Package Lead or planner | `DRAFT` | Proposed work retained; currently actionable immediately |
| `DRAFT` | Submit, Package Lead after readiness | `PLANNED` | Review alert to Lead Planner; work still appears actionable |
| `PLANNED` | Return with note, Lead Planner | `DRAFT` | Draft preserved; no work recall |
| `PLANNED` | Confirm, Lead Planner | `READY` | Package member confirmation alert; assignments remain visible |
| `READY` | Enter delivery after Coordination completion | `ACTIVE` | Delivery continues |
| Any permitted state | Cancel | `CANCELLED` | Tasks excluded from My Work |

## 5. Workflow Map

`Create package → assign Package Lead → define proposed team/tasks → submit for review → {return to draft | confirm READY} → release assigned delivery work → Control delivery`.

The current flow releases work at “define proposed team/tasks”; the corrected flow releases it at `READY`. Planning work remains available to the Package Lead throughout preparation and review.

## 6. Gap Analysis

| ID | Category | Problem | Evidence | Impact |
|----|----------|---------|----------|--------|
| G1 | Contradictory | Task owners are required before approval, but that assignment is treated as live work immediately. | `PackageSubmissionReadinessEvaluator` `TASK_PLAN`; `EventCollaborationService.listMyWork*` | Assignees may start unapproved work. |
| G2 | Inconsistent | My Work and task, output, and service-owner alerts treat draft work as active, while package confirmation has a separate handoff. | `MyWorkView`, `PackageDeliveryService.notifyPackageAssignment`, `PackageWorkflowNotificationService.notifyConfirmed` | Duplicate or confusing instructions. |
| G3 | Unsafe | A direct task update by its assignee is allowed before package confirmation. | `EventPermissions.canUpdateTask`; `EventCollaborationService.ensurePackageTaskCanChange` | Hiding a queue alone would not enforce the workflow. |
| G4 | Ambiguous | Package-team responsibilities do not distinguish preparation from approved delivery. | `getMyPackageResponsibilities`, `MyWorkView` | Non-leads may interpret draft roles as current delivery work. |
| G5 | Fragile | Reassignment sends an immediate generic task alert regardless of package lifecycle. | `EventCollaborationService.updateTask` | Returned/draft plans can trigger misleading alerts. |

## 7. Corrected Behavioral Model

### Purpose

Store proposed package assignments during planning and release executable work only when the Lead Planner confirms that package for the plan.

### Actors

- Lead Planner reviews and confirms the package; Package Lead sees the draft responsibility and prepares it.
- Other package members can be named during planning, but their assignment is planned until confirmation. After confirmation, active members see their scoped responsibility and assigned tasks.
- Server collaboration and notification services enforce the release rule for both event and organization views.

### Entry

Package workspace remains the planning entry. Event and organization My Work remain the execution entries. Confirmation is the release trigger. Direct task update requests must use the same release rule as the queue.

### Journey

Prepare proposed owner/task → submit → review. Return keeps proposals with the Package Lead for revision. Confirm changes the package to `READY`, sends the existing confirmation to its team, and makes open tasks available to assignees. Later reassignment sends an alert only if the package is already released. Cancellation removes tasks from active work.

### Actions

Create/assign before confirmation saves planned data without an execution alert. Package Lead and Lead Planner can edit the plan. Confirm releases work atomically through the existing lifecycle transition; no separate “publish tasks” step. Assignees can update their own task once released. Reassignment after release alerts the new assignee. Returning a plan preserves its proposed owners and removes its tasks from execution queues.

### States

Keep the existing package and task enums. Derive assignment state: `planned` when package is `DRAFT` or `PLANNED`; `released` when package is `READY`, `ACTIVE`, `DELIVERED`, or `ACCEPTED`; `unavailable` when `CANCELLED`, `CLOSED`, or the package cannot be verified. Do not persist a duplicate assignment state.

### Transitions

`DRAFT/PLANNED → assign/reassign → same state, planned`; `PLANNED → confirm → READY, released`; `PLANNED → return → DRAFT, planned`; `READY/ACTIVE → reassign → same state, released with alert`; `released → cancel/close → unavailable`. Failure leaves the previous state intact.

### Feedback

My Work shows the Package Lead's draft responsibility with a clear preparation label. Other assignees receive no actionable queue item or task alert until confirmation. Confirmation alert identifies the package and links to its work. Empty work copy explains that planned tasks appear after confirmation, without exposing unrelated package details.

### Rules

The release decision is made from the current package state on the server, within the event boundary. Missing package state fails closed. Task status updates by an ordinary assignee are denied before release; planning authorities may still prepare and revise draft task definitions. All task-list projections use one release policy.

### Permissions

Lead Planner and active Package Lead retain planning authority. Non-lead package members gain executable task access after `READY` only, limited to their own assigned item. Event and organization My Work must agree. No organization role alone converts an unapproved package task into released work.

### Failure Paths

Missing or stale package state leaves work unreleased. A stale task version returns a conflict and preserves the saved task. Failed submission or confirmation leaves assignments planned. Return for changes re-hides work without deleting assignment records. An alert failure must not cause a second approval or change the package state.

### Exit

Confirmed packages hand off to delivery, returned packages to preparation, and cancelled/closed packages to history. Draft assignments persist for later review. Event navigation and session expiry preserve saved state.

## 8. Permission Matrix

| Capability | Actor | Allowed | Conditions |
|------------|-------|---------|------------|
| Prepare package and proposed tasks | Lead Planner, active Package Lead | Yes | Scoped package authority; package editable |
| Review or confirm package | Lead Planner | Yes | Submitted and readiness guards satisfied |
| See draft package responsibility in My Work | Active Package Lead | Yes | Preparation label; link to package |
| See proposed task as active My Work | Other assignee | No | Until package is `READY` or later released state |
| Update assigned package task | Assignee | Yes | Own task, event access, active package membership, released package |
| View assigned work across organization | Assignee | Yes | Same release rule and tenant scope as event My Work |

## 9. Failure Matrix

| Failure | Resulting State | User Feedback | Recovery |
|---------|-----------------|---------------|----------|
| Package missing or inaccessible | Unavailable | Normal missing/forbidden response; no task release | Restore access or open valid package |
| Submission not ready | `DRAFT` | Existing readiness blockers | Complete the named planning fields |
| Review returns changes | `DRAFT`, planned | Existing return note to Package Lead | Revise and resubmit |
| Concurrent task update | Unchanged task | Existing version conflict | Refresh and retry |
| Assignee updates before release | Planned | Clear forbidden response | Wait for confirmation; Package Lead continues setup |
| Task alert delivery fails | Saved package/task state | Existing notification failure handling | Continue from My Work after confirmation |

## 10. Implementation Plan

1. **Behavioral correctness:** Problem: draft work looks executable. Desired: release only at `READY`. Affected: `EventCollaborationService.listMyWork*`. Dependency: package lifecycle lookup. Risk: legitimate planning work could disappear for the Package Lead. Order: first; preserve the lead's separate responsibility route.
2. **State model:** Problem: assignment phase is implicit. Desired: derive planned/released/unavailable from `DeliveryPackageStatus` without a new database status. Affected: collaboration service and `my-work-model`. Dependency: existing lifecycle transitions. Risk: invalid or missing package IDs; fail closed. Order: second.
3. **Business rules:** Problem: task, output, and service-owner assignment alerts fire during planning. Desired: suppress execution alerts until release and keep the existing confirmation handoff. Affected: `PackageDeliveryService.notifyPackageAssignment`, `EventCollaborationService.updateTask`. Dependency: shared release policy. Risk: duplicate alerts; use the package confirmation alert as the release notification. Order: third.
4. **Permissions:** Problem: direct task updates bypass queue visibility. Desired: ordinary assignees may act only after release, while planner/package-lead preparation continues. Affected: `EventPermissions.canUpdateTask` and application service guard. Dependency: actor and active package-team scope. Risk: accidental lockout of planning authorities. Order: fourth.
5. **API/backend:** Problem: event and organization queues can diverge. Desired: the same server filter for both APIs, with no new public contract. Affected: `EventCollaborationService`, `PortfolioWorkService` via delegation. Dependency: existing package port. Risk: extra lookups; cache package state within each list operation. Order: fifth.
6. **UI:** Problem: any package member is shown as responsible before approval. Desired: only the Package Lead sees preparation responsibility; release all active scoped roles after confirmation. Affected: `getMyPackageResponsibilities`, `MyWorkView`. Dependency: package status. Risk: role-label mismatch; use existing role labels. Order: sixth.
7. **Feedback/errors:** Problem: empty My Work offers no explanation for planned tasks. Desired: brief copy stating work appears after confirmation. Affected: `MyWorkView` empty text. Dependency: queue policy. Risk: implying a person has an assignment they cannot see. Order: seventh.
8. **Cleanup/refactoring:** Problem: lifecycle checks can be repeated inconsistently. Desired: one small shared server predicate and no duplicate status persistence. Affected: collaboration service. Dependency: preceding changes. Risk: needless abstraction; keep it local unless another service needs it. Order: last.

## 11. Verification Boundary

This review used repository source and documentation only. No automated tests, manual tests, or browser validation were performed because the developer will test manually. Runtime behavior, visual layout, network requests, and notification delivery remain unverified.

Implementation static checks: Java `compileJava --offline`, targeted frontend ESLint, and `git diff --check` passed. Frontend `tsc --noEmit` still reports existing errors in `messages-model.test.ts` and `package-planning-model.test.ts`; none point to the changed implementation files. These checks are not runtime validation.

## 12. Open Questions and Resolved Decisions

- Whether individual package contributors should receive a separate, explicitly named preapproval planning request is a later product decision. This change keeps preparation with the Package Lead and does not invent another task type.
- **Resolved gate distinction:** `READY` releases a package's assigned work and locks its approved planning data immediately. Coordination remains open for the Lead Planner to finish reviewing the full event plan before handover to Control.
- **Reopening an approved package:** the assigned Package Lead can reopen their `READY` package from its workspace notice. It returns to `DRAFT`, allowing edits; the Package Lead must submit it again and the Lead Planner must approve it again. Event governance retains a separate reopen action. Delivery progress and condition reports do not change package approval.
