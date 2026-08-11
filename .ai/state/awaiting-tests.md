# Awaiting Tests

Net-new tests identified during implementation but not yet written, per the
testing workflow in `CLAUDE.md` (Development Workflow, step 4). Each entry is
logged here at implementation time; tests are only written once the
repository owner reviews this list and explicitly asks for specific entries.

Remove an entry once its test has been written (and note the commit/PR), or
once the owner decides it's not worth covering.

## Package activity and discussion (2026-08-10)

### Migration backfills and constrains package history

- **Where:** `V143__package_activity_and_discussion.sql`.
- **Behavior to cover:** package-task conversations and provable child activity
  receive the correct package ID; comment/conversation and mention/member
  composite foreign keys reject cross-package rows; existing event-wide
  collaboration remains valid with null package identity.
- **Why it matters:** the feed must never mix another package's conversation or
  lose old package history during the migration.

### Package participation policy is enforced

- **Where:** `EventPermissions.canPackageAction`,
  `PackageCollaborationController`.
- **Behavior to cover:** Lead Planner and Delivery Lead can post; active
  Accountable, Responsible, Contributor, and Reviewer members can post only in
  their package; Observer and unrelated event members can only read; direct API
  requests cannot bypass the same policy.
- **Why it matters:** discussion is part of the package operating team, not an
  unrestricted event chatroom.

### Every discussion context belongs to the package

- **Where:** `PackageCollaborationService.resolveContext`.
- **Behavior to cover:** package, task, service, deliverable, decision, and
  related dependency contexts are accepted; another package's IDs, unknown
  context types, and unrelated dependencies are rejected without saving a
  conversation or comment.
- **Why it matters:** contextual collaboration is trustworthy only when the
  server proves what the message is attached to.

### Mentions notify exact package responsibility

- **Where:** `PackageCollaborationService.resolveMentions` and
  `notifyParticipants`.
- **Behavior to cover:** duplicate mentions notify once, cross-package and
  inactive memberships are rejected, invitation-pending members receive a
  corrective error, the selected record owner is included automatically, and
  the author is never notified about their own post.
- **Why it matters:** package notifications must reach the people who can act
  without becoming broad event noise.

### Comment correction and removal tolerate concurrent work

- **Where:** `PackageCollaborationService.editComment`, `deleteComment`, and
  `PackageCollaborationPanel`.
- **Behavior to cover:** only the author can mutate an active comment, stale
  versions are rejected, deleted comments cannot be edited or replied to,
  removal returns a tombstone without exposing the original body, and failed
  edit/delete requests keep their interface state for retry.
- **Why it matters:** collaborators need safe correction without silently
  overwriting another session or destroying package history.

### Archived packages are readable but inert

- **Where:** `PackageCollaborationService.requireMutablePackage`, generic task
  comment compatibility, and `PackageCollaborationPanel`.
- **Behavior to cover:** cancelled and closed packages return existing comments
  and activity but reject add/edit/delete from both the package endpoint and My
  Work's task-comment endpoint; the composer and author actions are absent.
- **Why it matters:** archived coordination must remain explainable without
  becoming active work again.

### My Work and the package share one task conversation

- **Where:** `EventCollaborationService.synchronizeTask`, `addComment`, and the
  package feed query.
- **Behavior to cover:** a new or migrated package task stamps its conversation
  with the package ID, a comment posted from My Work appears in the package
  feed, and package posting authority is enforced even through the generic task
  endpoint.
- **Why it matters:** planners must not encounter two disconnected discussions
  for the same responsibility.

### Lifecycle activity stays with the correct package

- **Where:** package command, delivery, commercial, deemed-acceptance, and task
  update services.
- **Behavior to cover:** package/team/budget/service/task/output/decision events
  carry package identity, dependencies appear in both affected package feeds,
  comment audit activity is not duplicated in the visible feed, and deleting a
  truly empty draft retains its event-wide deletion audit.
- **Why it matters:** the package timeline must remain complete even when its
  child records change state or ownership.

### SSE accelerates but never owns package state

- **Where:** `RealtimeSignal`, `use-event-stream.ts`, package collaboration
  hooks.
- **Behavior to cover:** a committed package change invalidates package and
  notification queries, an uncommitted transaction emits nothing, reconnecting
  refetches through REST, and the 60-second query interval refreshes data when
  SSE is unavailable.
- **Why it matters:** live collaboration must degrade safely instead of losing
  durable updates when a connection drops.

### Composer preserves planner input through failures

- **Where:** `package-collaboration-panel.tsx`.
- **Behavior to cover:** subject, body, mentions, and reply target clear only
  after success; failed post retains them; successful post clears them; loading
  failure provides retry; permission and archive states explain why posting is
  unavailable.
- **Why it matters:** a transient error must not make a planner reconstruct a
  detailed coordination update.

## Package decisions and dependency responsibility (2026-08-10)

### Migration preserves only provable dependency ownership

- **Where:** `V142__package_decisions_and_dependency_responsibility.sql`.
- **Behavior to cover:** an active predecessor Accountable/Responsible member
  is selected deterministically for an existing dependency, the same-package
  foreign keys reject unrelated memberships, and terminal decisions require
  both resolution text and a resolution time.
- **Why it matters:** migrated coordination must not invent ownership outside
  the package that owes the follow-through.

### Decision lifecycle enforces accountable action

- **Where:** `DeliveryPackageCommandService`, `DeliveryPackageController`,
  `PackageDecisionsDependenciesPanel`.
- **Behavior to cover:** create and reassign accept only active, invitation-
  accepted Accountable/Responsible members in the same package; decide and
  waive require explanations; terminal decisions reject later mutation; a
  failed request leaves the dialog populated for retry.
- **Why it matters:** a decision is useful only when one eligible person owns
  it and its final outcome remains trustworthy.

### Dependency follow-through owner is enforced

- **Where:** `DeliveryPackageCommandService`, dependency command endpoints,
  `PackageDecisionsDependenciesPanel`.
- **Behavior to cover:** create uses a valid supplied owner or the deterministic
  package default; cross-package, inactive, ineligible, and invitation-pending
  owners are rejected; an unowned legacy edge cannot be satisfied until it is
  assigned.
- **Why it matters:** the waiting package must always know which enabling-team
  member is expected to act.

### Open coordination blocks unsafe hand-off and acceptance

- **Where:** `DeliveryPackageCommandService` member updates and package
  acceptance.
- **Behavior to cover:** an owner with open decisions or active dependency
  follow-through cannot lose the relevant package role, and package acceptance
  refuses open decisions or active related blockers with corrective feedback.
- **Why it matters:** neither a role edit nor a terminal package transition may
  orphan unfinished coordination.

### Package attention explains decisions and dependencies

- **Where:** `CoordinationCommercialWorkspaceResponse`,
  `PackageAttentionPanel`.
- **Behavior to cover:** an incoming active blocking dependency produces
  BLOCKED attention, an overdue open decision or unowned outgoing dependency
  produces NEEDS_ATTENTION, and clearing the obligation restores the correct
  package state and next action.
- **Why it matters:** the control centre must translate records into what the
  accountable planner needs to do next.

### My Work follows exact package membership

- **Where:** `my-work-view.tsx`.
- **Behavior to cover:** only the exact member assigned to an open decision or
  outgoing dependency sees it in "Coordination waiting on you", and the link
  returns to the correct package workspace.
- **Why it matters:** responsibility must reach the person who can act without
  becoming a broad event-wide queue.

### Cancelling a package removes its live coordination effects

- **Where:** `DeliveryPackageCommandService.cancelPackage`.
- **Behavior to cover:** cancellation waives every open package decision and
  active related dependency with an audit reason, leaving no archived record
  blocking another live package.
- **Why it matters:** archived packages must be historically visible but
  operationally inert.

## Service, deliverable, and team hand-off continuity (2026-08-10)

### Migration preserves valid package ownership

- **Where:** `V141__package_service_and_deliverable_responsibility.sql`.
- **Behavior to cover:** a deliverable's valid historical event-team owner is
  mapped to the newest matching package membership, invalid ownership remains
  unassigned, and both service/output foreign keys reject another package's
  membership.
- **Why it matters:** migration must preserve only responsibility the package
  can prove without deleting operational history.

### Service coordinator roles are enforced

- **Where:** `PackageDeliveryService` engagement create, edit, and transition.
- **Behavior to cover:** active Accountable/Responsible members in the same
  package can coordinate a service; Contributor, Reviewer, Observer, inactive,
  cross-package, and invitation-pending memberships are rejected. A legacy
  unassigned service cannot advance until it is assigned.
- **Why it matters:** an external obligation must always have an internal
  coordinator with enough package authority to manage it.

### Deliverable ownership and reassignment are enforced

- **Where:** `PackageDeliveryService`, `PackageDeliveryController`,
  `ServiceDeliverablesPanel`.
- **Behavior to cover:** create/reassign accepts active executable package
  members only; unassigned output cannot be submitted or accepted; accepted or
  waived output cannot be reassigned; both package and service workspaces update
  after successful reassignment and explain failure.
- **Why it matters:** every promised output needs one responsible preparer while
  preserving the ownership history of terminal decisions.

### Team handoff cannot orphan open responsibility

- **Where:** `DeliveryPackageCommandService`, `PackageTeamPanel`.
- **Behavior to cover:** role change or Accountable replacement is blocked while
  the membership owns open tasks, active services, or unfinished deliverables;
  the error contains each blocking count, the form retains its edit, and retry
  succeeds after reassignment or terminal completion.
- **Why it matters:** changing a title must never silently detach real work from
  the package operating team.

### Readiness names missing operational ownership

- **Where:** `CoordinationReadinessEvaluator`, package readiness checklist.
- **Behavior to cover:** missing service coordinator or deliverable owner blocks
  readiness with a corrective action; fully assigned records clear the blocker.
- **Why it matters:** a package is not executable merely because records exist;
  its people must know who acts.

## Package task membership identity (2026-08-10)

### Migration preserves valid responsibility and clears invalid ownership

- **Where:** `V140__package_task_membership.sql`.
- **Behavior to cover:** existing package tasks backfill the active executable
  membership in their own package; loose assignments outside that boundary are
  cleared without deleting the task or its history.
- **Why it matters:** migrated production work must never silently preserve an
  ownership claim the package team does not grant.

### Package membership is enforced at create and reassign

- **Where:** `PackageDeliveryService`, `EventCollaborationService`.
- **Behavior to cover:** valid Accountable, Responsible, and Contributor
  memberships derive the My Work user; cross-package, inactive,
  Reviewer/Observer, invitation-pending, and raw-user assignments are rejected.
- **Why it matters:** the server must enforce the same package boundary even
  when a stale or manipulated client bypasses the picker.

### Package task selectors submit membership identity

- **Where:** `package-team-options.ts`, `add-package-record-dialog.tsx`,
  `edit-package-task-dialog.tsx`, `delivery-package-workspace-dialog.tsx`.
- **Behavior to cover:** every package task picker uses the package membership
  id while showing the person's name and responsibility; query invalidation
  updates both package workspace and My Work without refresh.
- **Why it matters:** all task surfaces must describe and mutate one ownership
  fact rather than drifting between event-person and package-team ids.

### Archived package work is inert

- **Where:** `PackageDeliveryService.createTask`,
  `EventCollaborationService.updateTask`.
- **Behavior to cover:** cancelled or closed packages reject new tasks and all
  task changes, including status-only edits through stale requests.
- **Why it matters:** archived work must not re-enter active coordination by a
  cached screen or direct API call.

## Coordination UX debt repair (2026-08-10)

### Assignment changes appear without refresh
- **Where:** `useUpdateTask`, `delivery-package-workspace-dialog.tsx`.
- **Behavior to cover:** assigning or unassigning a package task refreshes the
  package row and My Work from the same mutation without a full-page reload.
- **Why it matters:** stale ownership is operationally dangerous; people may
  believe they own work that has already moved.

### Task details can be edited from both task surfaces
- **Where:** `ad-hoc-task-detail.tsx`, `edit-package-task-dialog.tsx`.
- **Behavior to cover:** title, description, assignee, and due date save from
  My Work and the package workspace; validation or optimistic-version failure
  keeps the editor open and explains the failure.
- **Why it matters:** a task that can only be created or completed cannot be
  maintained as real coordination work.

### Unauthorized package CTAs are absent
- **Where:** `delivery-package-workspace-dialog.tsx`.
- **Behavior to cover:** a read-only or non-delivery planner does not receive
  add-task, add-service, add-deliverable, or mark-ready actions, while the
  package information remains visible.
- **Why it matters:** an unavailable action is a misleading promise and makes
  authority boundaries feel broken.

## Coordination Foundation — task exceptions and handoff (2026-08-09)

### Blocked work requires a reason
- **Where:** `Task`, `EventCollaborationService.updateTask`,
  `ad-hoc-task-detail.tsx`.
- **Behavior to cover:** OPEN/IN_PROGRESS work can be marked BLOCKED only with
  a non-blank reason; the reason is returned, shown in My Work and the package
  workspace, and clears when work resumes or completes.
- **Why it matters:** “blocked” must create an actionable coordination signal,
  not just a red status.

### Reassignment respects authority scope
- **Where:** `EventPermissions`, `EventCollaborationService.updateTask`,
  `delivery-package-workspace-dialog.tsx`.
- **Behavior to cover:** package accountable/responsible people and event
  delivery authorities can reassign; contributors and ordinary assignees can
  update progress but cannot transfer ownership; reassignment notifies the new
  assignee.
- **Why it matters:** responsibility can move deliberately without allowing
  an assignee to silently abandon or transfer work.

## Coordination Foundation — task responsibility flow (2026-08-09)

### Package tasks are actionable from My Work
- **Where:** `EventCollaborationService.updateTask`, `my-work-view.tsx`,
  `ad-hoc-task-detail.tsx`.
- **Behavior to cover:** an assigned `DELIVERY_PACKAGE_TASK` appears in My
  Work, the assignee can mark it DONE or reopen it, and a source-managed task
  still refuses direct editing.
- **Why it matters:** package responsibility must be executable work, not a
  read-only summary or a second task model.

### Package and personal views converge after a task update
- **Where:** `useUpdateTask`, `delivery-package-workspace-dialog.tsx`.
- **Behavior to cover:** after completion or reopening, both My Work and the
  package workspace receive the updated status; version conflicts stay on the
  current detail state and show the existing error feedback.
- **Why it matters:** two stale representations of one responsibility recreate
  the coordination disconnect this slice is removing.

## Coordination Foundation — custom role language (2026-08-09)

### Functional title is separate from authority role
- **Where:** `team-roster-tab.tsx`, `package-assignment-panel.tsx`.
- **Behavior to cover:** a planner can save a title such as “Technical
  Producer” while independently selecting the stable access role; the title
  appears in the roster and package assignment context while the stable
  authority meaning remains visible.
- **Why it matters:** planning teams use different language, but authorization
  must not depend on free text.

## 2026-08-09 — Coordination Slice 2 frontend (award → delivery → acceptance)

### `deemedCountdown` / `formatDate` helpers (deliverables panel)
- **Where:** `service-deliverables-panel.tsx` (`deemedCountdown`).
- **Behavior to cover:** a deadline >1 day out reads "Auto-accepts in N days";
  exactly 1 day → "tomorrow"; 0 or past → "today"; null / invalid ISO → null.
- **Why it matters:** this is the headline of the slice; an off-by-one or a
  wrong "today/tomorrow" boundary misstates how long a planner has to intervene.

### Deliverable panel action gating by status + permission
- **Where:** `service-deliverables-panel.tsx` (the `canSubmit` / `canDecide` /
  `canWaive` derivation).
- **Behavior to cover:** DEFINED/IN_PROGRESS/CHANGES_REQUIRED show "Mark
  submitted" only with `canManageDelivery`; SUBMITTED shows Accept + Request
  changes only with `canAcceptOutputs`; Waive shows from any non-terminal with
  `canAcceptOutputs`; ACCEPTED/WAIVED show no actions; the countdown shows only
  for SUBMITTED + deemed-enabled + a deadline.
- **Why it matters:** mirrors the backend transition guard and the two package
  authorities; a wrong gate either offers an action the backend will reject or
  hides one the planner needs.

### Acceptance-method + timing labels render
- **Where:** `service-deliverables-panel.tsx`, `planner-language.ts`
  (`DELIVERABLE_ACCEPTANCE_METHOD_LABELS`, `DELIVERABLE_TIMING_LABELS`,
  the `CHANGES_REQUIRED` fix in `DELIVERABLE_STATUS_LABELS`).
- **Behavior to cover:** an ACCEPTED deliverable shows "Accepted by a person"
  (EXPLICIT) vs "Auto-accepted" (DEEMED); timing profile renders the plain
  label; a CHANGES_REQUIRED status reads "Changes requested" (not the old,
  wrong "REJECTED" key).
- **Why it matters:** the REJECTED→CHANGES_REQUIRED key was a real mismatch —
  the backend never emits REJECTED, so the label silently fell through.

### `AcceptPackageFlow` step machine + success-modal survival
- **Where:** `accept-package-flow.tsx`.
- **Behavior to cover:** trigger shows only when `ready`; confirm step names
  the affected engagements + deliverables; a failed accept keeps the confirm
  step (toast, no success); a successful accept shows the terminal success
  modal AND that modal survives `ready` flipping to false (the flow stays
  mounted, gated by `ready` on the trigger only, not the whole component).
- **Why it matters:** the guided-lifecycle law requires a dismissible success
  modal; the naive parent-gated render tore it down on success (caught in
  browser verification).

### Stepwise package accept (`acceptPackageToAccepted`)
- **Where:** `service-workspace-view.tsx` and
  `delivery-package-workspace-dialog.tsx` (`acceptPackageToAccepted`).
- **Behavior to cover:** an ACTIVE package transitions DELIVERED then ACCEPTED
  (two awaited calls); a DELIVERED package transitions ACCEPTED only (one).
- **Why it matters:** the backend transition guard allows one stage per call
  while `readyToAccept` is true from ACTIVE — a direct ACTIVE→ACCEPTED 409s.
  **NB backend seam flagged separately** (see current-feature.md 2026-08-09).

## 2026-08-08 — Deliverable ↔ service-engagement link (create form + display)

### Deliverable create form offers and sends `serviceEngagementId`
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/add-package-record-dialog.tsx`
  (deliverable branch of `submit`; the "For which service?" `Select`).
- **Behavior to cover:** when `serviceEngagements` is non-empty, the deliverable
  kind renders the picker with a "Not tied to a service (package-level)" option
  plus one option per engagement; selecting an engagement sends its id as
  `serviceEngagementId`; leaving the default sends `undefined` (the `"none"`
  sentinel maps to `undefined`, never the string `"none"`); when
  `serviceEngagements` is empty the picker is not rendered and no
  `serviceEngagementId` is sent; the field resets on kind-change and on success.
- **Why it matters:** without the id the Service Workspace can never show a
  service's deliverables (it filters on this link), and Slice 2's whole
  submit→accept→cascade chain would be built on unlinkable deliverables. A
  regression here silently reinstates the empty-deliverables dead-end.

### Deliverable row shows its linked service (or package-level)
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/delivery-package-workspace-dialog.tsx`
  (the `engagementNameById` lookup + the deliverable row in Tasks & outputs).
- **Behavior to cover:** a deliverable with a `serviceEngagementId` renders
  `Service: <engagement name>`; an unknown/stale id renders
  `Service: Unknown service`; a null id renders `Package-level output`.
- **Why it matters:** the package view must mirror the same link the Service
  Workspace reads, so a planner can see at a glance which outputs belong to a
  service vs. the package itself.

### Engagement sourcing-phase collapse
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/planner-language.ts`
  (`engagementPhase`, `ENGAGEMENT_PHASES`).
- **Behavior to cover:** every one of the 13 `ServiceEngagementStatus` values maps
  to the expected phase (NEED_IDENTIFIED/BRIEF_READY → TO_SOURCE; SOURCING/
  QUOTES_RECEIVED/RECOMMENDED/AWARD_PENDING → IN_MARKET; AWARDED/CONTRACTED →
  SECURED; IN_DELIVERY → IN_DELIVERY; DELIVERED/ACCEPTED/CLOSED → DELIVERED;
  CANCELLED → CANCELLED), and `ENGAGEMENT_PHASES` stays ordered by `order`.
- **Why it matters:** this collapse drives the Services register's funnel summary,
  per-row status tone, and the phase filter. A miscategorised status would put a
  need in the wrong funnel bucket (e.g. counting an in-market service as "to
  source"), and the map must stay exhaustive as backend statuses evolve.
- **Added:** 2026-08-06, during `refactor/modern-dashboard-shell` (Services register).

### Services register grouping, summary, and states
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/services-view.tsx`.
- **Behavior to cover:** provider needs group under their delivery package with a
  correct `N services · $X estimated` subtotal; cancelled packages and cancelled
  engagements are excluded; the sourcing-position strip sums estimated spend and
  the funnel counts across active needs; the phase filter appears only when more
  than one phase is present, filters the register, and its filtered-empty state
  resets to All; missing-prerequisite (no packages) and true-empty (packages but
  no external need) each route to Master Plan; the `Source`/`Start sourcing`
  routes are hidden when the actor lacks `GOVERN_COORDINATION`.
- **Why it matters:** this is the external-delivery register and sourcing hand-off;
  a regression that mis-sums the funnel, shows controls for an empty collection,
  or leaks sourcing routes to a read-only actor would misreport commitment or
  break the projection/permission boundary.
- **Added:** 2026-08-06, during `refactor/modern-dashboard-shell` (Services register).

### Procurement stage collapse
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/planner-language.ts`
  (`procurementStage`, `PROCUREMENT_STAGES`).
- **Behavior to cover:** a null/undefined RFP status → `TO_PREPARE`; `DRAFT` →
  `DRAFTING`; `ISSUED` → `IN_MARKET`; `RESPONSES_RECEIVED`/`EVALUATION`/
  `RECOMMENDED` → `EVALUATING`; `AWARDED`/`CLOSED` → `AWARDED`; `CANCELLED` →
  `TO_PREPARE` (re-preparable). `PROCUREMENT_STAGES` stays ordered by `order`.
- **Why it matters:** this drives the Vendors procurement-position counts, the
  worklist stage labels/tones, and the stage filter. A miscategorised status
  would misreport where sourcing stands (e.g. an issued RFP counted as "to
  prepare"), and the map must stay exhaustive as RFP statuses evolve.
- **Added:** 2026-08-06, during `refactor/modern-dashboard-shell` (Vendors workspace).

### Vendors procurement workspace states and gating
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/rfp-builder/vendors-view.tsx`.
- **Behavior to cover:** service needs group under their package; the position
  strip counts each stage over active (non-cancelled) needs; the stage filter
  appears only with >1 present stage and filters the worklist; a `?serviceId=`
  deep link auto-selects that need once; the working panel renders the right
  surface per RFP state (no RFP → prepare prompt; DRAFT → shortlist/issue;
  ISSUED → record proposal; EVALUATION → recommend/award; AWARDED → contract
  hand-off); every mutation control (Prepare RFP, Shortlist, Issue, Record,
  Recommend, Award, Confirm contract) is hidden when the actor lacks
  `GOVERN_COORDINATION`.
- **Why it matters:** this is the procurement execution surface; a regression
  that mis-stages a need, shows controls for an empty collection, or leaks
  sourcing/award actions to a read-only actor would misreport procurement or
  break the permission boundary.
- **Added:** 2026-08-06, during `refactor/modern-dashboard-shell` (Vendors workspace).

### Record-proposal dialog defaults to the event currency
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/rfp-builder/record-rfp-proposal-dialog.tsx`.
- **Behavior to cover:** the currency field initialises from the `defaultCurrency`
  prop (the event currency) rather than a fixed `NGN`, and still lets the planner
  override it before submitting.
- **Why it matters:** a hardcoded currency silently records vendor quotes in the
  wrong denomination on any non-NGN event.
- **Added:** 2026-08-06, during `refactor/modern-dashboard-shell` (Vendors workspace).

### Vendors auto-selects a deep-linked service
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/rfp-builder/vendors-view.tsx`.
- **Behavior to cover:** mounting with `?serviceId=<id>` where the id matches a
  package service need selects that need (rail active + main panel), not the
  default first need; an unknown/absent id leaves the default selection; the
  seed applies once per distinct id and does not override a manual selection made
  afterwards under the same param.
- **Why it matters:** this is the Services → Vendors hand-off; a regression that
  ignored the param, or that kept re-forcing the URL selection over the planner's
  clicks, would break or hijack the sourcing entry point.
- **Added:** 2026-08-06, during `refactor/modern-dashboard-shell` (Services register).

### EmptyState wrapper renders and omits parts correctly
- **Where:** `client/packages/ui/src/components/empty-state.tsx`; piloted on
  `event-list.tsx`.
- **Behavior to cover:** given all props, it renders the icon chip
  (`data-slot="empty-icon"`), title, description, and an action inside
  `data-slot="empty-content"`, in that order; omitting `icon`/`title`/
  `description`/`actions` each drops exactly that slot without emptying the
  others; `className` reaches the root `Empty`. `align="start"` left-aligns the
  root/header/content (and relaxes the content max-width) while `align="center"`
  (default) keeps the centred layout — now relied on by every empty state in the
  app after the compound→EmptyState migration.
- **Why it matters:** this wrapper is now the required API for every "nothing
  here" state (CLAUDE.md Component Architecture rules 5–6). A regression that
  rendered an omitted slot, or dropped a passed one, would silently break empty
  states across the app as call sites migrate onto it.
- **Added:** 2026-08-05, during `refactor/modern-dashboard-shell` (typography/EmptyState pilot).

### PageHeader serif `display` title mode
- **Where:** `client/packages/ui/src/components/page-header.tsx`; piloted on
  `event-list.tsx`.
- **Behavior to cover:** with `display`, the `h1` carries `font-serif`
  (Fraunces) and `leading-tight`; without it, the `h1` carries `font-sans` (the
  existing default the two current call sites rely on). The eyebrow, description,
  and action-cluster layout are unchanged by the flag.
- **Why it matters:** `display` selects the app's title typeface. A regression
  that flipped the default, or dropped `font-sans` on the non-display path,
  would silently restyle every existing `PageHeader` (Master Plan, Budget) — the
  serif is meant to be reserved for marquee surfaces only.
- **Added:** 2026-08-05, during `refactor/modern-dashboard-shell` (typography pilot).

### PanelHeader icon-medallion header wrapper
- **Where:** `client/packages/ui/src/components/panel-header.tsx`; consumed on
  `event-overview-page-body.tsx` (Event essentials + People responsible panels).
- **Behavior to cover:** given `icon`/`eyebrow`/`title`, it renders the icon
  inside the standard tinted medallion, the eyebrow, and the title as an `h2`,
  in that order; `titleId` reaches the `h2` (so a `section` can be
  `aria-labelledby` it) and is absent when not passed; `className` reaches the
  root row and merges (not replaces) the base classes via `cn()`.
- **Why it matters:** this is now the required single-component API for the
  panel header pattern (CLAUDE.md Component Architecture rules 4–5). A
  regression that dropped `titleId`, changed the heading level, or stopped
  merging `className` would silently break panel headers and their
  `aria-labelledby` links across every call site as they migrate onto it.
- **Added:** 2026-08-05, during `refactor/modern-dashboard-shell` (overview alignment).

### Big Idea strategy-dossier hierarchy
- **Where:** `big-idea-view.tsx`, `big-idea-section.tsx`, and
  `objectives-editor.tsx`.
- **Behavior to cover:** strategic objectives remain the generation foundation,
  the creative proposition is the dominant north-star surface, Strategic
  Foundation opens by default, the shared Accordion keeps at most one supporting
  section open, sections retain their content and regeneration actions, and
  status/review/export controls preserve the current server-derived workflow.
  An empty objectives list shows only the manual-add entry point; Edit appears
  for persisted objectives, while Add/Save/Cancel appear only in edit mode.
- **Why it matters:** the presentation changed substantially, but generation,
  edit, review, and export behavior must remain one coherent Concept artifact.
- **Added:** 2026-08-04, during `refactor/modern-dashboard-shell`.

### Big Idea generation prerequisites
- **Where:** `big-idea-section.tsx`.
- **Behavior to cover:** generation remains blocked for read-only users, locked
  Concept, unconfirmed Brief Understanding, or missing objectives, and every
  blocked state continues to explain and link to its missing prerequisite. The
  state uses the shared Empty composition without changing the generation gate.
- **Why it matters:** a modern empty state must not weaken the guided Concept
  workflow or hide why generation cannot proceed.
- **Added:** 2026-08-04, during `refactor/modern-dashboard-shell`.

### Brief document workspace hierarchy
- **Where:** `brief-view.tsx`, `brief-page-body.tsx`, and
  `brief-source-version-row.tsx`.
- **Behavior to cover:** Brief Understanding opens as the primary tab, the
  status band reports the latest version and confirmed-chapter progress, and
  source history sorts newest first while linking stored documents and using
  the shared empty state when no source exists.
- **Why it matters:** the modern document hierarchy must preserve the Brief's
  audit trail and truthful server-derived status while reducing visual noise.
- **Added:** 2026-08-04, during `refactor/modern-dashboard-shell`.

### Brief budget remains contextual and read-only
- **Where:** `brief-understanding-document.tsx`.
- **Behavior to cover:** the Budget chapter projects the canonical EventBudget
  value but never exposes `BudgetEditor` or another budget-management action.
- **Why it matters:** the Brief explains the approved planning boundary;
  authoritative budget changes belong on the shared Budget surface.
- **Added:** 2026-08-04, during `refactor/modern-dashboard-shell`.

### Dashboard shell lifecycle navigation
- **Where:** `design-shell.tsx`, `event-sidebar.tsx`, and
  `lifecycle-switcher.tsx`.
- **Behavior to cover:** the shell renders one global header, the lifecycle
  switcher identifies the derived current stage and links to all built stages,
  the viewed stage owns the expanded sidebar section, and mobile navigation
  closes after a destination is selected.
- **Why it matters:** the compact shell must preserve the full 5C mental model
  and keyboard-accessible navigation after removing the permanent stepper and
  second breadcrumb bar.
- **Added:** 2026-08-04, during `refactor/modern-dashboard-shell`.

### Overview command-centre hierarchy
- **Where:** `event-overview-page-body.tsx`.
- **Behavior to cover:** the highest-priority readiness blocker remains the
  primary action, handover metrics retain their server-derived values, missing
  facts use warning semantics, and the invitation prompt appears only during
  the onboarding condition.
- **Why it matters:** the visual redesign must not weaken the Overview's role
  as a truthful operational command centre.
- **Added:** 2026-08-04, during `refactor/modern-dashboard-shell`.

### Canonical color-role contract
- **Where:** `client/packages/ui/src/styles/variables.css` and the shared UI
  Tailwind theme bridge.
- **Behavior to cover:** both modes define every canonical role, legacy color
  variables remain absent, and the documented foreground/background pairs meet
  their WCAG contrast targets.
- **Why it matters:** a future one-off token or mode override could silently
  recreate the duplicate palette or make a shared component unreadable.
- **Added:** 2026-08-04, during `refactor/oklch-color-system`.

### Shared button semantic colors
- **Where:** `client/packages/ui/src/components/button.tsx`.
- **Behavior to cover:** primary and danger button states resolve exclusively
  through the canonical role tokens in light and dark mode.
- **Why it matters:** the shared button is the application action standard, so
  a local shade regression would spread across every workflow.
- **Added:** 2026-08-04, during `refactor/oklch-color-system`.

### Assigned packages in My Work
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/collaboration/my-work-view.tsx`;
  event-level personal work queue.
- **Behavior to cover:** packages with an ACCOUNTABLE assignment matching the
  signed-in user's event-team membership appear in My Work and link to
  Coordination; packages assigned to another planner do not appear.
- **Why it matters:** package ownership must be discoverable from the planner's
  personal queue without duplicating package editing behavior in My Work.
- **Added:** 2026-07-29, during `feature/package-owner-journey`.

### My Work package deep link
- **Where:** `delivery-package-board.tsx`, `master-plan-view.tsx`, and
  `my-work-view.tsx`.
- **Behavior to cover:** a My Work package link carries the package id to the
  Coordination Master Plan, and the matching package workspace opens after
  package data loads.
- **Why it matters:** assigned planners should not have to scan the whole
  package portfolio to begin their work.
- **Added:** 2026-07-29, during `feature/package-owner-journey`.

### Canonical package workspace route
- **Where:** `app/(dashboard)/events/[eventId]/coordination/packages/[packageId]/page.tsx`.
- **Behavior to cover:** the canonical package URL resolves to the selected
  package workspace and preserves the package id through navigation.
- **Why it matters:** package links need a stable destination that can later
  become a full-page workspace without changing My Work or other projections.
- **Added:** 2026-07-29, during `feature/package-owner-journey`.

### Full-page package workspace presentation
- **Where:** `AppDialog` presentation mode and
  `package-workspace-page.tsx`.
- **Behavior to cover:** the canonical package route renders the package
  workspace as a full page while compact package-board usage remains a modal;
  both surfaces preserve the same package mutations and readiness behavior.
- **Why it matters:** planners need a persistent working surface for package
  ownership, while small portfolio contexts should remain compact.
- **Added:** 2026-07-29, during `feature/package-owner-journey`.

### Scoped Coordination authorization
- **Where:** `EventPermissions.canPackageAction`,
  `DeliveryPackageController`, `PackageDeliveryController`, and the
  frontend event-authorization helper.
- **Behavior to cover:** the Lead Planner governs the Coordination portfolio
  and accepts final outputs; the Delivery Lead can manage dependencies and
  delivery execution but cannot mutate commercials or accept final outputs;
  accountable and responsible assignees can manage their package; contributors
  can manage assigned delivery work; reviewers and observers cannot mutate;
  unrelated package assignments are denied.
- **Why it matters:** event-level RBAC must not allow a team member to mutate
  every package, budget, service, or output simply because they can access the
  event.
- **Added:** 2026-07-29, during `feature/package-owner-journey`.

### Concept lifecycle authorization
- **Where:** `EventPermissions.canEventAction`,
  Concept/Big Idea/Approval controllers, and Concept lifecycle endpoints.
- **Behavior to cover:** only Lead Planners may edit, approve, reopen, or
  govern Concept lifecycle changes; assigned reviewers may submit a review
  decision without receiving Concept-edit authority; Delivery Leads,
  collaborators, and unassigned reviewers may read/comment but cannot mutate
  Concept; plan-ID routes must enforce the same policy as event-ID routes.
- **Why it matters:** Concept approval and reopening change the authoritative
  baseline that every later lifecycle stage relies on.
- **Added:** 2026-07-29, during `feature/package-owner-journey`.

### Delivery package stage correction
- **Where:** `DeliveryPackageCommandService.validateTransition` and
  `delivery-package-workspace-dialog.tsx`.
- **Behavior to cover:** an authorized package planner can move one adjacent
  stage backward; skipped stages and closed-package changes are rejected; a
  cancelled package can be restored to PLANNED; an ACCEPTED-to-DELIVERED
  correction clears the acceptance timestamp; assigned collaborators cannot
  transition or restore package lifecycle stages.
- **Why it matters:** an accidental stage selection must be reversible without
  allowing arbitrary lifecycle jumps or leaving stale acceptance evidence.
- **Added:** 2026-07-29, during `feature/package-owner-journey`.

### Governed delivery package removal
- **Where:** `DeliveryPackageCommandService`, `CoordinationCommercialPort`,
  `DeliveryPackageController`, and `RemoveDeliveryPackageDialog`.
- **Behavior to cover:** governance roles may delete a DRAFT containing only
  its basic fields and owner assignment; allocations, ledger entries, provider
  services, deliverables, tasks, RFPs, or dependencies reject deletion;
  non-empty packages require reasoned cancellation; collaborators cannot call
  either endpoint; cancellation remains restorable.
- **Why it matters:** package cleanup must not erase commercial or operational
  history, while accidental empty drafts should remain removable.
- **Added:** 2026-07-29, during `feature/package-owner-journey`.

### Visible package archive and activity history
- **Where:** `MasterPlanView`, `DeliveryPackageBoard`, and the package mutation
  hooks in `use-corporate-plan.ts`.
- **Behavior to cover:** cancelled packages leave the active board and appear
  in the recoverable Archived packages section; deleted drafts disappear;
  cancellation and deletion refresh the workspace and collaboration activity
  queries; the Master Plan renders the latest delivery-package activity.
- **Why it matters:** durable backend records are not useful to planners unless
  the workspace clearly shows what changed and where cancelled work went.
- **Added:** 2026-07-29, during `feature/package-owner-journey`.

### Package cancellation commercial closeout
- **Where:** `PackageCommercialService`,
  `CommercialPositionCalculator`, `DeliveryPackageCommandService`, and
  `BudgetView`.
- **Behavior to cover:** cancellation deactivates active allocations and
  appends authoritative reversal records for effective estimates and supplier
  quotes; commitments, invoices, payments, and credits remain effective;
  cancelled packages reject new planning allocations but accept settlement
  invoices, payments, and credits; draft corrections do not supersede approved
  facts; Budget separates cancelled package records from active planned spend.
- **Why it matters:** cancelled scope must return unused capacity without
  erasing liabilities, actual spend, or the append-only audit trail.
- **Added:** 2026-07-29, during `feature/package-owner-journey`.

## Format

```
### <short title>
- **Where:** <file/class/component>
- **Behavior to cover:** <what the test should assert>
- **Why it matters:** <what could regress silently without it>
- **Added:** <date>, during <branch/task>
```

## Pending

### Open Questions status summary
- **Where:** `open-questions-view.tsx`.
- **Behavior to cover:** only unresolved clarification issues contribute to the
  status summary; the summary distinguishes an empty queue, open questions
  with owners, and open questions that still need assignment.
- **Why it matters:** the planner needs an accurate answer to whether the
  checkpoint needs attention before they interpret the resolution queue.
- **Added:** 2026-07-30, during `feature/concept-guided-workflow`.

### Big Idea prerequisite route
- **Where:** `big-idea-section.tsx`.
- **Behavior to cover:** when generation is blocked by an unconfirmed Brief
  Understanding, its review link goes to the Brief Understanding anchor in the
  Concept workflow.
- **Why it matters:** a blocked planner must land on the actual prerequisite,
  not a legacy or ambiguous route.
- **Added:** 2026-07-30, during `feature/concept-guided-workflow`.

### Brief Understanding action buttons
- **Where:** `brief-understanding-document.tsx`.
- **Behavior to cover:** chapter confirmation and client-confirmation controls
  retain their existing disabled conditions and mutations when rendered through
  the application-standard `MainButton`.
- **Why it matters:** the shared action API must not weaken the Concept gate.
- **Added:** 2026-07-30, during `feature/concept-guided-workflow`.

### Readiness review routes
- **Where:** `PlanReadinessEvaluator.understandingRoute` and the Concept
  readiness checklist.
- **Behavior to cover:** the Brief Understanding readiness review link returns
  the canonical Brief anchor rather than the legacy Understanding route.
- **Why it matters:** readiness guidance is a primary recovery path when a
  Concept gate blocks the planner.
- **Added:** 2026-07-30, during `feature/concept-guided-workflow`.

### In-context client contact creation
- **Where:** `client-contact-quick-add.tsx`, `client-contact-dialog.tsx`,
  Brief Understanding, and ClientApprovalGate.
- **Behavior to cover:** adding a valid contact from a blocked Concept action
  refreshes recipients, closes the modal, and selects the new contact for the
  client-approval request; invalid or failed saves remain in the modal with a
  semantic error.
- **Why it matters:** a missing recipient must not force the planner out of
  the active approval workflow or leave them unsure whether the save worked.
- **Added:** 2026-07-30, during `feature/concept-guided-workflow`.

### Concept commercial navigation and approval ownership
- **Where:** Concept navigation, `ConceptCommercialView`, and
  `ConceptApprovalPipeline`.
- **Behavior to cover:** Commercial is a distinct Concept destination;
  approval renders only internal review and client approval; a missing
  guardrail offers a direct route to Commercial.
- **Why it matters:** commercial authority must be set before the approval
  gate, not mixed into the review decision.
- **Added:** 2026-07-30, during `feature/concept-guided-workflow`.

### Scope coverage evaluation (ADR-019 slice 3)
- **Where:** `ScopeCoverageEvaluator.evaluate`
- **Behavior to cover:** a populated `accommodation` section (roomsRequired > 0)
  with no `accommodation` slug selected yields a gap; the same section with the
  slug selected yields none; a section of **all-false booleans** yields no gap
  (this is the case a generic non-null check would get wrong, and every section
  bar a few is mostly primitive booleans); a section answered by *any* of its
  expected slugs counts as covered (AV production without a separate event-tech
  platform is not a gap); a null normalization returns empty rather than
  throwing.
- **Why it matters:** this is the entire replacement for the mandatory
  baseline. If it under-reports, a service the model forgot is invisible; if it
  over-reports, planners learn to ignore it and it stops working. The
  all-false-boolean case is the specific trap.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Coverage gaps are derived, not stored
- **Where:** `BudgetEstimateService.toView`
- **Behavior to cover:** adding a service that answers a gap makes the gap
  disappear on the next read without regenerating the estimate.
- **Why it matters:** stored gaps would go stale and contradict the estimate
  they describe — the same failure the live variance recomputation avoids.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Uncatalogued money is counted (ADR-019 slice 2)
- **Where:** `BudgetEstimateAnalyzer.estimatedTotal`, `ContingencyCalculator.enforceFloor`
- **Behavior to cover:** a draft with lines totalling X and uncatalogued items
  totalling Y reports `estimatedTotal` of X+Y (plus contingency); the
  contingency floor is computed on X+Y, so resolving an item does **not**
  change the reserve.
- **Why it matters:** slice 1 introduced the opposite behaviour — uncatalogued
  money vanished from the total, which is the silent under-costing the design
  exists to prevent. A regression is invisible: the estimate simply reads low.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Uncatalogued resolution and the acceptance gate
- **Where:** `BudgetEstimateService.resolveUncatalogued` / `approveEstimate`
- **Behavior to cover:** MAPPED with a slug outside the subtype's catalog is
  rejected; ONE_OFF without a workstream or without a capability is rejected;
  an unknown item id throws; a valid resolution persists and leaves other
  items untouched. `approveEstimate` throws while any item is UNRESOLVED and
  succeeds once all are resolved.
- **Why it matters:** the gate is the only thing stopping an estimate with a
  known gap reaching the client approval package. The disabled button is an
  affordance, not the guarantee.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Line edits preserve uncatalogued items
- **Where:** `concept-budget-estimate.tsx` → `useUpdateBudgetEstimate`
- **Behavior to cover:** saving a line-amount edit sends the existing
  `uncatalogued` array unchanged, so items survive the round trip.
- **Why it matters:** the TS compiler caught this once (the draft literal
  omitted the field). Dropping it would silently unblock the acceptance gate —
  the estimate would become acceptable because the gap was forgotten, not
  because it was closed.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Uncatalogued panel render states — NOT YET VERIFIED IN A BROWSER
- **Where:** `uncatalogued-scope-panel.tsx`, `budget-estimate-panel.tsx`
- **Behavior to cover:** unresolved items show both resolution controls;
  resolved items show the decision instead; Accept is disabled with the count
  shown while any remain; the panel is absent when `uncatalogued` is empty.
- **Why it matters:** **this component has never been rendered.** Nothing in
  the current environment produces uncatalogued items — the Noop provider (the
  configured default) now emits only catalog services by construction, so it
  generates none, and a live provider may not either. Build, typecheck, lint,
  and tests pass, but that only proves it compiles. A fixture that injects an
  uncatalogued item is needed before this panel can be trusted.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Catalog vocabulary enforcement (ADR-019 slice 1)
- **Where:** `BudgetEstimateService.canonicalise`
- **Behavior to cover:** a line with a valid slug takes the catalog's display
  name and keeps its amount (the existing
  `generatePersistsGeneratedEstimateWithAnalysis...` test now feeds slug
  `venue` but does **not** assert the label became "Venue Hire" — that
  assertion is the missing piece); a line with an unknown slug moves to
  `uncatalogued` with its amount preserved; a line with a null slug likewise;
  the contingency line still survives `enforceFloor` afterwards with its null
  slug intact.
- **Why it matters:** this is the only provider-independent guarantee of the
  single vocabulary — Anthropic and DeepSeek are prompt-only. A regression
  silently reintroduces the two-vocabulary drift that had a "Catering" budget
  line funding hotel accommodation.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (catalog-driven estimate, slice 1).

### Dynamic estimate schema
- **Where:** `BudgetEstimateAi.estimateJsonSchema`, `OpenAICorporateEventGateway.estimateBudget`
- **Behavior to cover:** the generated string is valid JSON and its
  `catalogServiceSlug` enum contains exactly the supplied slugs; the gateway
  falls back to `ResponseFormat.jsonObject()` when the catalog is empty.
- **Why it matters:** a malformed schema makes the provider reject every
  response, so estimation fails wholesale rather than degrading. The
  empty-catalog fallback exists because an empty enum is invalid JSON Schema.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Offline provider speaks catalog
- **Where:** `NoopCorporateEventGateway.estimateBudget`
- **Behavior to cover:** every emitted line carries a slug present in
  `prompt.catalogServices()`; an empty catalog yields
  `BudgetEstimateDraft.empty()` rather than free-text lines.
- **Why it matters:** this is the configured default provider
  (`application.yaml`). If it drifts back to free-text labels, the default
  configuration produces an estimate where every line is uncatalogued.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Selection reads the whole UOB, unfiltered by conditions
- **Where:** `BudgetEstimateService.buildPrompt` / `catalogOptions`
- **Behavior to cover:** the prompt carries the complete
  `CorporateEventNormalization` and the **unfiltered** catalog for the subtype
  — assert `catalogOptions(null)` returns the 15 base services including the
  6 formerly condition-gated ones, proving `resolvedWorkstreams` is no longer
  in the selection path.
- **Why it matters:** the retired condition system's defect was reading three
  UOB fields and never `scope`. A regression to a flattened projection, or to
  `resolvedWorkstreams`, would reintroduce it invisibly — nothing else fails.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Every catalog lane has responsibilities (invariant)
- **Where:** `CorporateEventCatalog` — `RESPONSIBILITIES_BY_WORKSTREAM` vs every
  lane emitted by `SHARED_WORKSTREAMS` + `workstreamExtras(subtype)`.
- **Behavior to cover:** for every event subtype, every workstream the catalog
  emits resolves to a non-empty responsibility list. Iterate all
  `CorporateEventSubtype` values, collect base + extra lanes, assert none maps
  to `List.of()`.
- **Why it matters:** ten subtype lanes shipped as labels with a lead role and
  no accountable work because `getOrDefault(slug, List.of())` swallowed the
  gap — that is what made "Media & PR" read as a duplicate of
  "Communications, Marketing & Media" on a real plan. The `log.warn` added now
  makes it visible, but only a test makes it impossible to reintroduce.
  Currently verified only by a shell `comm` check (23 lanes / 23 sets), which
  nothing re-runs.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### ServiceNode carries the real budget-line link
- **Where:** `PlanningDashboardSnapshotService.toServiceNode` →
  `PlanningDashboardSnapshotResponse.ServiceNode.budgetLineId`.
- **Behavior to cover:** a `ServiceRequirement` with `budgetLineId` set
  serialises that id on the snapshot's service node, and it is distinct from
  the catalog-authored `budgetLineIds` list beside it.
- **Why it matters:** the field was declared on the frontend type but never
  sent, so the service workspace could write a funding link and never read one
  back — a linked service rendered "Not linked" while the Budget page showed
  it correctly. Two views of one fact disagreeing is the exact failure class
  being worked on.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Budget-link panel lane scoping and error surfacing
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/dashboards/shared/service-budget-link-panel.tsx`
- **Behavior to cover:** lines in the service's own lane (and lines with no
  lane) appear under the fundable group and are selectable; lines belonging to
  another lane appear disabled under "Budgeted to other workstreams" with that
  lane named; a rejected link renders the server's message rather than failing
  silently; `workstream-`-prefixed service codes still resolve to the right
  lane.
- **Why it matters:** the server already refuses cross-lane links with a
  precise explanation and the UI discarded it — "the budget link is not
  working" was entirely this. Also guards the code-normalisation, which
  duplicates a server-side rule and is the most likely thing to drift.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### ContingencyCalculator floor enforcement
- **Where:** `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/ContingencyCalculator.java`
- **Behavior to cover:** `enforceFloor(draft, rate)` — no contingency line
  present (adds one at `subtotal × rate`); AI-proposed contingency already
  meets/exceeds the floor (kept as-is, not topped up or reduced); AI-proposed
  contingency below the floor (topped up to the floor); multiple lines
  matching `isContingencyLine` (summed before comparing to the floor); empty
  `lines` (subtotal 0, contingency 0, but a line still exists — never
  "missing"); a `null` rate (falls back to `DEFAULT_RATE`). Also
  `isContingencyLine` label-matching edge cases (case-insensitivity,
  "Contingency reserve", "Contingency (10%)", a real cost line that merely
  contains the word later in its label should NOT match).
- **Why it matters:** This is the canonical subsystem making contingency
  "non-negotiable" — a regression here silently reintroduces the exact bug
  reported (contingency missing/zero on the operational budget).
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (contingency enforcement + budget-rail lockdown).

### BudgetEstimateService contingency-rate persistence and floor re-enforcement
- **Where:** `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateService.java`
- **Behavior to cover:** `generateEstimate` with an explicit rate persists it
  on the `BudgetEstimate`; omitting the rate on a *regenerate* reuses the
  estimate's previously persisted rate rather than reverting to
  `DEFAULT_RATE`; `updateDraft` re-applies the floor so a planner edit that
  zeroes out or removes the contingency line comes back at/above the floor
  on save; `approveEstimate` re-applies the floor once more before
  snapshotting, so an approved version can never carry an under-funded
  reserve even if some other path slipped through.
- **Why it matters:** This is the "enforced everywhere, always" guarantee the
  repository owner explicitly asked for — each of the three write paths is a
  separate place the guarantee could quietly stop holding.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### BudgetEstimateBridgeService.previewPendingImports matches the real import
- **Where:** `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateBridgeService.java`
- **Behavior to cover:** For the same approved estimate + existing budget
  lines fixture, `previewPendingImports(...)`'s `pendingLineCount` and
  `contingencyPending` agree with what `seedLinesFromApprovedEstimate(...)`
  would actually do (nothing pending after a real import; N pending before
  one; contingency-only pending when regular lines are already imported but
  the estimate's contingency changed). Also the "no approved estimate yet"
  and "no budget yet" cases both return `hasPending: false` /
  `pendingLineCount: 0` without throwing.
- **Why it matters:** The Import button's new "N new line(s)" / "All
  estimate lines imported" labels are only trustworthy if this preview and
  the real import share one truth — a regression here would make the button
  lie about whether there's anything left to import.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Budget rail is read-only (no regression to inline edit)
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/budget-builder/budget-summary-bar.tsx`
- **Behavior to cover:** Rendering `BudgetSummaryBar` with a sample budget
  produces no `<input>`/editable affordance for Total Budget or Contingency
  — only plain text figures, matching Subtotal/Grand Total/Remaining. A
  render/snapshot test would catch someone reintroducing an inline edit
  here later.
- **Why it matters:** This is the literal bug the repository owner reported
  ("a planner should never be able to edit the budget like this") — worth a
  regression guard precisely because it's easy to "helpfully" re-add later.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Contingency rate field and Import button states
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/budget-builder/budget-estimate-panel.tsx`
  (`ContingencyRateField`) and `budget-estimate-reference.tsx` (import label).
- **Behavior to cover:** `ContingencyRateField` syncs its displayed value
  from `estimate.contingencyRate` when it changes and passes the edited
  percentage (as a 0–1 rate) to `onGenerate`. The Import button shows
  "Import as budget lines" when pending data hasn't loaded yet (safe
  default), "Import N new line(s)" when `pendingLineCount > 0`, "All
  estimate lines imported" (disabled) when `hasPending` is false.
- **Why it matters:** Verified manually via a live browser session for this
  change (see current-feature.md), but no automated guard exists yet against
  a future regression in either component.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Concept "Open questions resolved" checklist counts contradictions only
- **Where:** `PlanReadinessEvaluator.isConceptQuestion` (server) and, as a
  regression guard, `BriefIngestionService.enrichFromNormalization` /
  `EventProjectionService`.
- **Behavior to cover:** given a `CorporateEventNormalization` with
  `clarificationQuestions()` populated (e.g. venue address, timezone,
  accessibility, accommodation, compliance gaps) but no `contradictions()`,
  ingesting a brief creates **no** `PlanningIssue` rows for those gaps, and
  the Concept readiness snapshot's `OPEN_QUESTIONS_RESOLVED` check is
  satisfied (no open planning issues) even though those fields remain unset
  on the `Event`. Separately, a genuine contradiction (`contradictions()`
  populated, or a brief-vs-form mismatch) still produces a
  `CONFLICTING_INFORMATION` issue and the checklist still reports it as
  unresolved. A `SYSTEM_RULE` issue (from `SystemRulePlanningIssueService`,
  e.g. missing event date/attendance/budget/venue name/objective) should
  still count as unresolved too (`resolutionItemType == null` case).
- **Why it matters:** This is the fix for the reported bug (checklist showed
  "5 open planning issue(s)" that were invisible/unreachable on the actual
  Open Questions page). A regression here would silently reintroduce either
  the stuck-checklist bug or a false-green checklist that hides real
  contradictions.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (Open Questions / Concept checklist mismatch fix).

### BriefDateNormalizer format tolerance
- **Where:** `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/BriefDateNormalizer.java`
- **Behavior to cover:** `extractDates(String)` for each supported shape — ISO
  (`2026-09-18`, `2026/09/18`), single natural-language dates (`18 September 2026`,
  `September 18, 2026`, `18th September 2026`, abbreviated month `18 Sep 2026`),
  same-month ranges both orders (`Sep 15-17, 2027`, `15-17 September 2027`,
  `September 15 to 17, 2027`), a JSON-ish list string (`["2027-09-15", "2027-09-17"]`),
  and the "give up" cases that must return an empty list rather than guess
  (`"TBC"`, `"Dates not yet confirmed"`, an invalid calendar date like
  `"2026-13-40"`, ambiguous slash-only numeric dates like `"03/04/2026"`).
- **Why it matters:** This is the canonical subsystem now shared by
  `EventProjectionService`, `BriefIngestionService`, and
  `EventFieldResolutionHandler` for turning an AI-emitted date fact into a
  `LocalDate` — a regression here silently reintroduces the original bug
  (Event Profile date not populating) across all three call sites at once.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration` (brief
  date extraction fix).

### UOB → Event Profile date projection, end-to-end
- **Where:** `BriefIngestionService.ingest(...)` (first ingest and re-ingest
  paths) and `EventProjectionService.apply(...)`.
- **Behavior to cover:** A brief whose AI-extracted `eventIdentity.dates`
  comes back in a non-ISO format still results in `Event.startDate`/`endDate`
  being set after ingest — i.e. an integration-level test that stands in for
  a non-compliant provider response (mock `BriefAnalysisPipeline` to return a
  normalization with `dates: ["18 September 2026"]`) and asserts the
  resulting `Event` has the parsed date, not `null`.
- **Why it matters:** This is the actual user-visible symptom reported (date
  shows correctly in the Brief Understanding review screen but "Not
  confirmed" on the Event Profile dashboard); a unit test on the normalizer
  alone wouldn't catch a future regression in how its output gets wired back
  into the projection fields.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration` (brief
  date extraction fix).

### Generation groups the estimate's services instead of re-selecting them
- **Where:** `CorporatePlanGenerationService.budgetScopedWorkstreams(...)`,
  `budgetLinesForService(...)`, `budgetNamesCatalogServices(...)`.
- **Behavior to cover:**
  - **Catalog-native budget:** given budget lines whose `sourceEstimateRef` is
    a catalog slug, a service is generated when and only when a line names it.
    A catalog service with no line must NOT appear, even when an unplaced line
    shares its lane's chart-of-accounts heading — this is the "Catering funds
    Hotel Accommodation" defect, and identity mode must make it unreachable.
  - **Pre-catalog budget:** given lines whose refs match no catalog slug, the
    legacy heading/label inference tiers still run, so plans generated before
    ADR-019 keep generating the services they always did.
  - **Mode boundary:** one catalog-native line among otherwise free-text lines
    flips the whole plan to identity mode. This is deliberate but it is the
    riskiest edge — a half-migrated budget silently loses its free-text
    services. Worth a test that pins the chosen behavior either way.
- **Why it matters:** This is the load-bearing half of ADR-019 slice 5. It is
  the only thing standing between the estimate's decision and the Master Plan,
  and its failure mode is silent: services quietly missing from a plan, or
  quietly restored across lanes.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (ADR-019 slice 5).

### The four internal lanes persist unconditionally
- **Where:** `CorporatePlanGenerationService.budgetScopedWorkstreams(...)`.
- **Behavior to cover:** With an empty budget and with a fully funded budget,
  `commercial-supplier-management`, `stakeholder-governance`,
  `crew-and-staffing`, and `closeout-and-reconciliation` are always generated,
  with their responsibilities attached. A catalog assertion belongs with it:
  these four are exactly the service-less lanes, for every corporate subtype —
  verified by hand on 2026-07-26 across all 19 subtypes, but nothing enforces
  it, so adding an external service to one of those four would silently make
  it droppable.
- **Why it matters:** The service floor was deliberately moved off services and
  onto internal lanes. If a lane stops persisting, the plan loses procurement,
  governance, crew, or closeout accountability with no error.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (ADR-019 slice 5).

### Resolved uncatalogued scope reaches the operational budget
- **Where:** `BudgetEstimateService.importableUncatalogued(...)` and
  `BudgetEstimateBridgeService.importableLines(...)` / `seedLinesFromApprovedEstimate(...)`.
- **Behavior to cover:** A MAPPED item imports as a budget line carrying the
  catalog service's display name and slug as `sourceEstimateRef` (so generation
  then groups it onto that service by identity). A ONE_OFF item imports under
  the planner's own label with the capability they assigned and no catalog
  slug. A MAPPED item whose slug the catalog no longer offers still imports,
  under its own label, rather than being dropped. Re-running the import is
  idempotent for both. `previewPendingImports` counts them, so the Import
  action cannot claim there is nothing to do.
- **Why it matters:** Before this, a resolved item stayed in `uncatalogued[]`
  and never became a budget line — the estimate total counted the money and the
  budget silently omitted it. That is under-costing an event, the exact failure
  the holding line exists to prevent, and identity-mode generation would have
  dropped the service too.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (ADR-019 slice 5).

### Uncatalogued scope resolves to a service of its own, never onto another
- **Where:** `BudgetEstimateService.resolveUncatalogued(...)` and
  `importableUncatalogued(...)`; `BudgetEstimateDraft.UncataloguedItem.isResolved()`.
- **Behavior to cover:**
  - `resolveUncatalogued` with `MAPPED` is rejected; with `ONE_OFF` and a
    workstream + capability it succeeds and reverts the estimate to DRAFT.
  - `isResolved()` is false for `MAPPED` and for `UNRESOLVED`, true only for
    `ONE_OFF` — so a pre-2026-07-26 draft cannot pass the acceptance gate.
  - **The money-loss regression, and the important one:** an item resolved onto
    a catalog slug that another estimate line already uses must not be dropped
    at import. Build an estimate with an `av-production` line plus an item
    resolved as its own service, import, and assert the budget total equals the
    estimate total. Observed live before the fix: estimate CN¥16,500,000 vs
    imported budget CN¥15,600,000, with the UI reporting "All estimate lines
    imported".
  - A draft still carrying `MAPPED` deserializes rather than throwing.
- **Why it matters:** This is the one failure mode the escape hatch exists to
  prevent, and it failed silently and in the planner's favour — the numbers
  looked clean while CN¥900,000 was gone.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (ADR-019 slice 5 follow-up).

### Uncatalogued scope is resolved by cost heading, not by workstream
- **Where:** `BudgetEstimateService.resolveUncatalogued(...)`;
  `uncatalogued-scope-panel.tsx` (`ItemResolver`, `ResolvedNote`);
  `concept-budget-estimate.tsx`.
- **Behavior to cover:**
  - **The regression that motivated this, and the important one:** the resolver
    dropdown must offer options on an event whose plan has no workstream rows.
    Render `UncataloguedScopePanel` with an unresolved item and assert the
    select lists all nine capabilities. Observed live before the fix: the
    dropdown was empty on every event in the database, because it was fed from
    `GET /plans/{planId}/workstreams` — Coordination-stage rows that do not
    exist yet at Concept, where this panel lives. `SELECT count(*) FROM
    workstreams` was 0 repo-wide, so no item could ever be resolved and no
    estimate carrying uncatalogued scope could ever be accepted.
  - `resolveUncatalogued` with `ONE_OFF` + `oneOffCapability` and **no**
    workstream succeeds, stamps that capability, and reverts the estimate to
    DRAFT.
  - `resolveUncatalogued` with `ONE_OFF` and neither a capability nor a lane is
    rejected with the "needs a cost heading" message.
  - Backward compatibility: `ONE_OFF` + `oneOffWorkstream` only (no capability)
    still derives the heading via `headingForLane` and succeeds — an older
    client, or a draft saved before this change, must not break.
  - `ResolvedNote` renders the heading for a new item, and still renders the
    lane as a trailing note for a legacy item that carries one.
- **Why it matters:** The acceptance gate depends on every item being
  resolvable. While the dropdown was empty the gate was unpassable, so an
  estimate with uncatalogued scope could not reach the client at all — and the
  workstream it asked for was discarded at import anyway, since `EstimateLine`
  carries only a capability.
- **Added:** 2026-07-27, during `fix/uncatalogued-scope-capability-selection`.

### Resolved uncatalogued scope becomes a service, not just money
- **Where:** `BudgetEstimateBridgeService.ensureServicesForResolvedScope(...)`,
  `scopeLinesMissingServices(...)`, `newServiceForResolvedScope(...)`;
  `ServiceRequirement.generateServiceCode(...)`.
- **Behavior to cover:**
  - Importing an approved estimate that carries a resolved uncatalogued item
    creates one `ServiceRequirement`: named from the line, categorised by the
    line's capability, `workstreamId` null, status `NEEDS_REVIEW`,
    `budgetLineId` pointing at the imported line, `allocatedAmount` equal to the
    line. Verified live: `{imported:2, skipped:0, servicesCreated:1}`.
  - **Idempotency, and the one that matters most:** re-running the import
    creates no second service. Verified live: the re-run returned
    `{imported:0, skipped:2, servicesCreated:0}`. A duplicate here would
    double-count the work against one budget line.
  - **The repair path:** a budget whose lines are all imported but whose scope
    has no service reports `pendingServiceCount > 0` and the next import creates
    it without touching lines. Verified live: after deleting the service,
    pending read `{pendingLineCount:0, pendingServiceCount:1, hasPending:true}`
    and the import returned `{imported:0, skipped:2, servicesCreated:1}`. This
    is what repairs scope imported before this change.
  - Two uncatalogued items sharing a label must not produce two services for the
    one budget line they both match (the distinct-by-line-id guard).
  - An event with no plan, or an estimate with no resolved scope, creates
    nothing and does not throw.
  - `generateServiceCode` returns the same code for the same name+id from both
    call sites (generation and the import), and handles a name with no letters
    (`SRVC-` prefix) and a name shorter than four letters.
- **Why it matters:** Before this, resolved scope reached the budget as money
  with no service behind it — the line read "not yet decomposed into services"
  permanently, and the work had no owner, no readiness, and no place on the
  plan. The idempotency and repair cases are the risky ones: the first can
  double-create, the second is the only thing that fixes already-imported data.
- **Added:** 2026-07-27, during `fix/uncatalogued-scope-capability-selection`.

---

## `server/scripts/seed-concept-ready-event.sql` — dev fixture drift guard

- **What it should cover:** an assertion that a freshly seeded event passes
  exactly six of the eight `PLAN_FOUNDATION` blocker checks, with
  `BUDGET_ESTIMATE_APPROVED` and `EVENT_PLAN_APPROVED` the two that fail.
- **Why it matters:** the seed hand-writes two JSON payloads —
  `CorporateEventNormalization` into `brief_understandings.draft_json` and
  `BigIdea` into `corporate_event_plans.big_idea_json`. Neither is produced by
  the domain model, so a field rename in either record silently degrades the
  fixture: the gate quietly drops to 5/8 and the next person assumes their own
  change broke it. This is the one failure mode the fixture cannot self-report.
- **Awkwardness worth weighing before writing it:** the seed is SQL run outside
  the JVM, so a test would have to either shell out to psql from an
  integration test, or duplicate the payloads as Java fixtures — and a
  duplicate drifts just as easily as the thing it guards. A cheaper option is
  a smoke assertion in an existing readiness integration test that builds the
  same state through the services, which at least fails loudly when the record
  shape moves.
- **Verified manually on 2026-07-27:** seeded event evaluated live against
  `GET /api/v1/events/{id}/stages/CONCEPT/readiness` returned exactly the
  expected 6/8 with the right two open; generating an estimate on it produced
  13 lines across 6 chart-of-accounts headings plus 2 unresolved uncatalogued
  items, and acceptance was correctly blocked until they are resolved.
- **Added:** 2026-07-27.

### Estimate imports itself at Concept readiness, and the ordering conflict closes
- **Where:** `MarkStageReadyService`; `CorporatePlanGenerationService.budgetChangedSince(...)`
  and `coordinationProposalStatus(...)`; `coordination-entry-prompt.tsx`;
  `master-plan-view.tsx`.
- **Behavior to cover:**
  - `markStageReady(CONCEPT)` imports the approved estimate. Verified live: 0
    budget lines before, 2 after, with no manual import.
  - `markStageReady` for any other stage imports nothing.
  - **The non-fatal contract, and the one most likely to regress:** when the
    import throws (budget LOCKED, budget out for approval, currency mismatch),
    the stage still transitions to READY_FOR_GATE and the call returns success.
    `MarkStageReadyService` is deliberately not `@Transactional` for this — a
    future edit adding the annotation would silently roll the stage back, and
    no existing test would catch it.
  - Marking ready twice imports nothing the second time (the importer is
    idempotent, so this should hold without extra guarding).
  - `budgetChangedSinceGeneration` is false before generation, false right
    after generating, and true once a budget line is added, re-costed, or
    removed. Verified live in that order via the proposal-status endpoint.
  - `workstreamsGenerated` is false for a plan with no lanes and true after
    generation — it drives whether the Coordination prompt appears at all.
  - The entry prompt renders both actions, is dismissible, and does not
    re-appear after dismissal within the same visit; it shows the
    "client needs to approve" copy when the concept is not approved.
- **Why it matters:** Plan generation reads the budget lines to decide which
  services exist, so generating before importing produced a materially
  different plan from generating after — two planners doing the same work in a
  different order got different events. The import is now pinned to a fixed
  lifecycle point, which only holds if the non-fatal contract above holds.
- **Added:** 2026-07-27, during `fix/uncatalogued-scope-capability-selection`.

### One flat catalog, and two event types derived from the brief
- **Where:** `CorporateEventCatalog.EXTENDED_ENTRIES` and `workstreams(...)`;
  `EventTypeClassifier`; `BriefUnderstandingService.stampEventType(...)`;
  `V120__two_event_types.sql`; `form-field.tsx` (read-only select).
- **Behavior to cover:**
  - **The regression the merge exists to prevent:** every catalog service is
    reachable regardless of subtype. `GeneratePlanConceptApprovalGateTest`
    already asserts the exact slug set and caught a real omission during this
    change (`strategy-facilitation` was dropped while folding) — keep it, and
    extend it to assert the lane count is 13 and that no service points at a
    lane the catalog does not define.
  - Awards, entertainment, and gift services resolve for an event with no
    subtype at all — the case that produced "scope with no catalog service" on a
    leadership summit.
  - `EventTypeClassifier` returns SOCIAL_EVENT for "wedding reception",
    CORPORATE_EVENT for "Leadership Summit", and CORPORATE_EVENT for null,
    blank, and unrecognised text. **The default matters most:** there is no
    social catalog yet, so a wrong SOCIAL_EVENT strands an event with no
    services. Also assert the deliberately-absent terms still classify as
    corporate — "awards gala", "corporate dinner", "christmas party".
  - `stampEventType` writes only when the derived type differs, and does nothing
    when the event id is unknown or the normalization has no event identity.
  - Regenerating the UOB from a re-uploaded brief can change the stored type.
  - A read-only select is not reachable: `aria-disabled="true"`, `tabIndex -1`,
    `pointer-events: none`. Before this change it was only mouse-blocked, so a
    keyboard user could still open it and change a derived field.
- **Why it matters:** The subtype was a guess made before the brief was read
  that silently narrowed the catalog; event type is the same guess one level up,
  and it selects the catalog itself. Both are now derived from evidence.
- **Added:** 2026-07-27, during `fix/uncatalogued-scope-capability-selection`.
## 2026-07-28 — ADR-020 Coordination commercial backbone

- `CommercialGuardrailService`: save/confirm/reopen, target not above ceiling,
  and confirmed guardrails refusing silent edits. This protects the new
  Concept commercial-authority boundary.
- `DeliveryPackageCommandService`: initialization from a confirmed guardrail,
  exactly-one accountable owner replacement, readiness requirements, forward
  lifecycle transitions, and deliverable-based acceptance. These are the core
  package invariants.
- `PackageCommercialService` and `CommercialPositionCalculator`: controlled
  allocations cannot exceed authority after contingency; superseded/reversed
  ledger facts do not double-count; forecast is calculated per package; a
  supplier commitment requires a package engagement. These protect the new
  source of financial truth.
- `PackageDeliveryService`: internal tasks may belong to external/hybrid
  packages, engagement creation follows delivery strategy, deliverable owners
  belong to the event, and explicit acceptance is recorded. These prove the
  corrected service/task distinction.
- `CoordinationCommercialQueryService`: one package workspace contains its
  assignments, allocations, engagements, deliverables, and package-scoped
  WorkItems without leaking another event's records.
- Real PostgreSQL migration test for
  `V123__coordination_commercial_backbone.sql`, including the partial unique
  accountable-owner index and full V1→V123 chain. H2 does not execute Flyway,
  so backend unit tests cannot validate this schema.

## 2026-07-28 — ADR-020 demo seed data

- `server/scripts/seed-concept-ready-event.sql`: automated Postgres smoke test
  that runs the seed in a disposable database and asserts the seeded event has
  one confirmed commercial guardrail, one Coordination plan, five delivery
  packages, package assignments, allocations, service engagements,
  deliverables, package-scoped WorkItems, ledger entries, and one commercial
  baseline version.
- **Why it matters:** this fixture is now the fastest way to judge the
  guardrail → package → service/task/deliverable/ledger journey. If the schema
  drifts, the demo can silently stop proving the overhaul unless the count and
  relationship expectations are checked automatically.

### Supersession — real lifecycle seed runner

- The active fixture is now `server/scripts/seed-concept-ready-event.sh` plus
  `server/scripts/seed-real-lifecycle-event-foundation.sql`, not the old direct
  final-state SQL.
- Add an automated smoke test that runs the lifecycle seed against a disposable
  backend/database and asserts: event was created through the API, Brief
  Understanding is confirmed, Big Idea is approved, guardrail is confirmed,
  internal concept review is approved by the assigned reviewer, public client
  approval locks the Concept, Coordination proposal/commit creates 7 service
  graph nodes, and the package APIs create 5 packages with allocations,
  engagements, deliverables, and ledger entries.

## 2026-07-28T10:35:00+01:00 — Awaiting tests: Coordination blueprint UX
- `client/apps/eventorch-app/src/modules/events/_views/coordination/delivery-package-blueprint-panel.tsx`: add a component test proving accepted blueprint source references render as Added and disabled, while unaccepted blueprints open the review flow. This matters because the recommendations should not create duplicate packages by accident.
- `client/apps/eventorch-app/src/modules/events/_views/coordination/create-delivery-package-dialog.tsx`: add a component test proving an `initialDraft` pre-fills name/outcome/scope/controlled fields and submits source provenance. This matters because the guided journey must still persist canonical packages.
- `client/apps/eventorch-app/src/modules/events/_views/coordination/rfp-builder/service-picker.tsx`: add a component test proving services are grouped by category and display their catalog-service identity. This matters because vendor sourcing needs to explain why service labels differ from broader delivery package names.
### Package timeline defaults and validation
- **Where:** `DeliveryPackageCommandService`
- **Behavior to cover:** creating a package with no `scheduleWindow` defaults
  to `PRE_EVENT`; `schedule(...)` requires an explicit window and rejects an
  end date before the start date.
- **Why it matters:** invalid timing would corrupt the pre-event/event-day/
  post-event projection before the frontend ever renders the timeline.
- **Added:** 2026-07-28, during `refactor/coordination-commercial-backbone`.

### Package dependency graph invariants
- **Where:** `DeliveryPackageCommandService.createDependency`
- **Behavior to cover:** self-edges and cross-plan edges are rejected; a valid
  edge persists as active with default `FS`, zero lag, blocking `true`, and
  medium criticality.
- **Why it matters:** the package graph must stay package-owned and cannot
  quietly collapse back into service-owned or invalid dependency edges.
- **Added:** 2026-07-28, during `refactor/coordination-commercial-backbone`.

### Package dependencies in workspace projection
- **Where:** `CoordinationCommercialQueryService.getWorkspace`
- **Behavior to cover:** the workspace payload returns package dependencies
  alongside packages.
- **Why it matters:** timeline and dependency-map views should render from one
  Coordination workspace read model instead of reassembling graph state in the
  frontend.
- **Added:** 2026-07-28, during `refactor/coordination-commercial-backbone`.

### Package critical-chain projection
- **Where:** `package-planning-model.ts`
- **Behavior to cover:** active acyclic dependencies produce the longest
  duration-weighted package chain; satisfied/waived edges do not extend it;
  a graph with no edges highlights no package; unscheduled packages receive
  stable provisional dates in their event phase.
- **Why it matters:** graph and timeline must highlight the same sequence, and
  a false critical-path badge would teach planners to distrust the view.
- **Added:** 2026-07-28, during `refactor/coordination-commercial-backbone`.

### Migration guard: entity/schema column type parity
- **Where:** `V126__widen_deadline_warning_days.sql`;
  `UserNotificationPreference.deadlineWarningDays`.
- **Behavior to cover:** a real-Postgres migration test (V1→V126 chain, same
  pattern as the V123 test) asserting `user_notification_preferences
  .deadline_warning_days` is `integer`, and that the `BETWEEN 1 AND 7` check
  constraint still exists and rejects 0 and 8.
- **Why it matters:** V61 declared this column `SMALLINT` while the JPA field
  is `int` (→ Hibernate `INTEGER`), which fails schema validation on every
  boot until this migration runs. Nothing currently guards against a future
  migration reintroducing a narrower type for an `int`/`long` field.
- **Added:** 2026-07-29, during `refactor/coordination-commercial-backbone`
  (bootRun failure fix).
### Package-owner readiness checklist
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/delivery-package-workspace-dialog.tsx`;
  accountable package workspace.
- **Behavior to cover:** assigned planners should see readiness checks for
  ownership, delivery approach, budget treatment, target date, accepted output,
  and delivery work; the Mark package ready action should remain disabled until
  all applicable checks pass and should request the existing READY transition.
- **Why it matters:** the package assignment must lead to a governed next step,
  not leave the planner to discover required setup across unrelated panels.
- **Added:** 2026-07-29, during `feature/package-owner-journey`.

## Lifecycle authorization: service and procurement ownership

- `EventPermissions.canServiceAction`: verify service owners can manage only their assigned service, while lead/delivery planners retain portfolio authority and unrelated collaborators are denied.
- `EventPermissions.canRfpAction` and `ProcurementController`: verify RFP mutations are constrained to the owning delivery package and event boundary.
- `ServiceCoordinationController` and `ServiceDeliverableController`: verify reads remain event-visible while mutations require service delivery authority.
- Why it matters: service and vendor actions are the main path by which an event collaborator could otherwise gain unbounded coordination control.
## Lifecycle authorization: Control and lifecycle visibility

- `ControlCentreController`, `CloseoutController`, `EventDocumentController`, `EventClientContactController`, and `EventTeamMemberController`: verify lifecycle visibility uses `VIEW_EVENT` and contact/team mutations use their dedicated governance action.
- Why it matters: every lifecycle surface must share the centralized policy vocabulary before frontend gates can reliably mirror it.
## Lifecycle authorization: Control ownership and collaboration

- `PlanningIssueController`: verify risk/issue administration requires `MANAGE_RISKS`, while assigned users may still resolve their own issue through the contextual policy.
- `CollaborationController`: verify work-item creation requires `GOVERN_COORDINATION`, assigned users can update their own work, and event members retain read/comment access.
- `ServiceLifecycleController`: verify lifecycle transitions cannot bypass service ownership because the endpoint now has an explicit authorization gate.
## Lifecycle authorization: remaining Coordination and proposal paths

- `DeliveryPackageController`: verify package creation, assignment, dependency changes, and baseline actions use portfolio governance rather than legacy `EDIT_PLAN`.
- `ProposalController`: verify proposal review decisions are limited to the service owner or authorized planner.
- `PlanIntelligenceController`: verify concept-intelligence writes require `EDIT_CONCEPT`.
## Frontend authorization gates

- `MyWorkView`: verify the Add work item affordance is visible only to lead and delivery planners, matching backend `GOVERN_COORDINATION`.
- Why it matters: UI controls must not advertise actions that the server will reject for service owners or collaborators.
## Frontend Coordination governance gate

- `PackagePlanningWorkspace`: verify collaborators/service owners can inspect dependency graphs but cannot create blockers, accept inferred dependencies, or satisfy dependency edges; lead and delivery planners retain those controls.
- Why it matters: dependency topology is event-level coordination governance, not an incidental package-owner edit.
## Authorization audit and revocation

- `EventPermissions`: verify centralized policy decisions emit structured allow/deny audit records with user, event, action, role, and denial reason.
- Membership revocation: verify removing/suspending organization membership or removing the event-team row denies subsequent event actions immediately.
- Why it matters: authorization must be observable and revocation must not depend on token expiry or UI state.
## Durable authorization audit trail

- `AuthorizationAudit`, `AuthorizationAuditService`, `V127__authorization_audits.sql`: verify allow/deny decisions persist with organization, event, user, action, role, reason, and timestamps.
- Transaction behavior: verify an audit write uses an independent transaction and a persistence failure does not grant or deny access unexpectedly.
## Authorization audit query surface

- `AuthorizationAuditController`: verify only event governance members can read an event's authorization decisions and that the response is event-scoped.
- `AuthorizationAuditService.list` and `AuthorizationAuditPort`: verify the interface layer does not access JPA directly and decisions are returned newest-first.
## Lifecycle transition authorization

- `EventController`: verify phase/stage activation, readiness, and completion require `MANAGE_LIFECYCLE`; concept reopening requires `EDIT_CONCEPT`.
- Why it matters: lifecycle transition authority must be distinct from generic plan approval and must be visible in the centralized audit trail.
## Legacy authorization compatibility boundary

- `EventPermissions.canByEventIdOrSlug` and `canByPlan`: verify legacy permission names translate to the centralized action vocabulary and no longer use the old role-grant implementation.
- Why it matters: older controllers must remain protected by the same policy while their annotations are migrated.
## Frontend authorization audit data layer

- `EventsService.getAuthorizationAudit` and `useAuthorizationAudit`: verify the frontend loads event-scoped audit decisions through `HttpAdapter` and the canonical query registry.
- Why it matters: governance UI must consume the same persisted evidence as backend authorization review.
## Frontend authorization audit panel

- `AuthorizationAuditPanel`: verify non-governance users do not receive the audit panel, while governance users see recent allow/deny decisions and reasons.
- Why it matters: event authorization and revocation must be observable in the same workspace where planners manage the event.
## Shared frontend action policy

- `event-authorization.ts`: verify `canEventAction` mirrors backend event-level role rules for governance, lifecycle, commercial, and collaboration actions.
- `MyWorkView` and `PackagePlanningWorkspace`: verify UI gates consume the shared evaluator rather than local role comparisons.
## Audit controller boundary

- `AuthorizationAuditController`: verify it delegates one complete application use case and contains no event-resolution orchestration.
## Visible lifecycle authorization status

- `EventAuthorizationStatus` in `DesignShell`: verify every event lifecycle page shows the current event role and distinguishes governance access from assigned-work access.

## Visible Concept authorization guards

- `EventActionGuard`: verify denied event actions render the supplied fallback and do not render mutation controls, while allowed actions render their children.
- `EventOverviewView` and `EventOverviewPageBody`: verify collaborators can view event facts but cannot see Edit event details or Invite team controls.
- `UnderstandingContent` and `BriefUnderstandingDocument`: verify collaborators can read the UOB but cannot edit sections, confirm chapters, submit review changes, or reopen Concept.
- Why it matters: frontend restrictions must make the server policy understandable and prevent collaborators from being offered actions they cannot complete.

## People and Settings authorization slice

- `TeamRosterTab`, `MemberRow`, and `PendingInvitationRow`: verify only `MANAGE_TEAM` users can invite, add, edit, remove, or revoke event-team members and invitations; other roles retain roster visibility.
- `ClientContactsTab` and `ClientContactRow`: verify client-contact, portal-access, and governance-request mutations are hidden from non-governance event members.
- `RolesPermissionsView`: verify the reference displays all seven event roles and explains that Organization Admin is organization-scoped, not an event-team assignment.
- Why it matters: membership administration is the source of effective event access and must not be confused with ordinary event collaboration or client portal access.

## People page access-context layout

- `EventTeamAndClientsView` and `PeopleScopeCard`: verify the People page explains the separate planning-team, assigned-work, and client-portal boundaries without exposing mutation controls to unauthorized roles.
- Why it matters: permission UX should explain the access model before users attempt an action, reducing confusion around event roles versus assignments.

## Concept clarification approval boundary (2026-07-29)

- `PlanningIssueResolutionService`: an assigned planner answer must persist as `ANSWERED` with generated patches unapplied; a Lead Planner or Delivery Lead approval applies them, while rejection reopens the issue.
- `ClarificationQuestionsPanel` and `ResolutionItemCard`: answered questions remain in readiness and expose approve/reject actions only to event governance.
- `PlanningIssueController`: approve/reject endpoints enforce the event-level Concept governance permission.
## Roles and permissions settings alignment

- `client/apps/eventorch-app/src/modules/events/_views/settings/roles-permissions-view.tsx`
  - Verify the settings page lists only the active five event roles and shows the backend permission mapping, including `POST_TO_FEED` and the restricted `DELIVERY_LEAD` permissions.
  - Verify organization-admin access is explained as organization membership access rather than an assignable event role.
  - These are net-new UI reference behaviors introduced to keep the settings page aligned with the active authorization model.

- `client/apps/eventorch-app/src/modules/events/_views/settings/roles-permissions-view.tsx`
  - Verify the assignment-scoped matrix distinguishes event roles from package,
    service, procurement, work-item, planning-issue, and concept-review access.
  - Verify each assignment row explains both the allowed action and the
    condition that limits it to the assigned resource.
  - This is a net-new UI reference matrix; it must not imply assignment access
    is a replacement for backend authorization checks.

- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-view.tsx`
  - Verify the event overview no longer renders the Authorization activity
    panel for governance users.
  - This removes an obsolete overview surface without removing the underlying
    authorization audit capability.

- `client/apps/eventorch-app/src/modules/events/_views/coordination/delivery-package-workspace-dialog.tsx`
  - Verify the package readiness dialog no longer renders the delivery strategy
    tag, while health and package actions remain visible.

## Package budget and provider-service estimates

- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/PackageDeliveryService.java`
  - Verify a provider-service estimate cannot be negative or make the active
    service-estimate total exceed the package allocation.
- `client/apps/eventorch-app/src/modules/events/_views/coordination/create-delivery-package-dialog.tsx`
  - Verify package creation presents one package allocation and an estimate for
    every provider service.
- `client/apps/eventorch-app/src/modules/events/_views/coordination/delivery-package-workspace-dialog.tsx`
  - Verify package allocation, provider-estimate total, and unallocated
    headroom remain visibly aligned after loading the workspace.
- These are net-new commercial relationship and validation behaviors.

- `client/apps/eventorch-app/src/modules/events/_views/coordination/create-delivery-package-dialog.tsx`
  - Verify the package modal no longer grows to full viewport height, keeps its
    header and footer visible, and scrolls only the form body when needed.
  - Verify the modal uses the wider workspace-style layout and always keeps one
    package-budget row present without a delete action.
  - Verify Overview, Budget, Delivery, and Tasks & outputs are separate tabs
    and switching tabs preserves the entered values.
  - Verify the final tab set is Overview, Budget & delivery, and Tasks & outputs;
    the three Overview selects share one row and the textareas have readable
    height.
  - Verify provider-service delete buttons stay icon-sized instead of stretching
    across an implicit grid column.
- `client/apps/eventorch-app/src/modules/events/_views/coordination/master-plan-view.tsx`
  - Verify the Timeline & dependencies and Add delivery package actions use
    compact button sizing and fit the Coordination header.
- `client/apps/eventorch-app/src/modules/events/_views/collaboration/my-work-view.tsx`
  - Verify cancelled/archived packages no longer appear in the planner's active
  package ownership section, while they remain available in Coordination
  archive/history views.
- `server/src/main/resources/db/migration/V131__event_retirement_cascade_and_audit_retention.sql`
  and `EventService.deleteEvent`
  - Verify event deletion removes event-owned operational rows, including
    legacy rows whose event foreign keys were previously absent.
  - Verify audit records retain with a null event reference, authorization
  audits remain available, and one deletion audit is written.
- `client/apps/eventorch-app/src/modules/events/components/delete-event-dialog.tsx`
  - Verify active PLANNING events show Close event and explain that deletion is
    available after cancellation; CANCELLED events show Delete event.
  - Verify the action uses the application MainButton and does not describe
    closing as an immediate permanent deletion.
  - Verify confirming Close event calls the status endpoint and never calls the
    destructive delete endpoint.
- `client/apps/eventorch-app/src/modules/events/_views/catalog/portfolio-snapshot.tsx`
  - Verify cancelled events contribute to the total and render as their own
    grey wheel segment and legend entry.
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/DeliveryPackageCommandService.java`
  and `EventCollaborationService`
  - Verify cancelling a package marks direct package tasks as CANCELLED,
    preserves their records/comments, and removes them from active My Work.
  - Verify unrelated legacy SERVICE_TASK work remains unaffected because it has
    no DeliveryPackage parent relationship.
## Concept guided workflow

- `concept-workflow-model.ts`: cover the ordered next-action resolver for
  missing brief, unconfirmed Understanding, open questions, review waiting,
  client approval waiting, and completed Concept handoff. This protects the
  single workflow definition as more Concept pages are refactored.
- `concept-workflow-view.tsx`: cover rendering the current action and
  checkpoint statuses from the existing query data. This matters because the
  Concept home is now the planner's primary orientation surface.
- `concept-workflow-context.tsx`: cover preserving the current Concept step,
  linking back to the workflow home, and routing the next action correctly
  from each detail page. This matters because the context bar is the guard
  against page jumps and lifecycle context loss.
- `internal-review-step.tsx` and `client-approval-gate.tsx`: cover visible
  success and semantic error feedback for review decisions and client approval
  requests, including keeping the governance dialog open for retry. This
  matters because approval is a high-consequence workflow boundary.
- `concept-workflow-model.ts`: verify completed, current, waiting, and upcoming
  statuses remain sequential when an early Concept checkpoint is incomplete.
  This prevents the workflow rail from presenting several competing next
  actions.
- `event-navigation.ts`: verify lifecycle entry links open the Concept
  workflow home while the Brief section remains available as a detail route.

## Event Overview commercial workspace

- `event-overview-page-body.tsx`: verify a blocking readiness check becomes the
  single primary planning action and falls back to the current stage workspace
  when the backend does not supply a route.
- `event-overview-page-body.tsx`: verify event facts and accountable people
  render as semantic definition lists, with missing values called out without
  status pills, numbered dots, or generic card containers.
- `event-overview-page-body.tsx`: verify Concept handover language reflects the
  live outcome, blocker count, warning count, and coverage percentage.
- These behaviors protect the Overview's new job as a concise orientation and
  decision surface. Per repository policy, no new tests were authored before
  owner review.

## Brief and event sidebar commercial redesign

- `event-sidebar.tsx`: verify Workspace, the viewed lifecycle stage, and Event
  records render as the only navigation groups; the active destination uses
  the rule-based state and the duplicate other-stage trail is absent.
- `brief-view.tsx` and `brief-page-body.tsx`: verify the Brief exposes one
  source-upload action, keeps the interpreted baseline primary, and renders
  source versions as linked history rows when a document id is available.
- `brief-understanding-document.tsx`: verify chapter expansion, confirmation,
  source metadata, review state, and editable sections remain functional after
  the card and badge containers were removed.
- `brief-understanding-document.tsx`: verify an event with no saved client
  contacts shows only the compact client-confirmation row and modal launcher;
  recipient guidance and the submit action appear only after a contact exists.
- `document-outline.tsx`: verify active and health state are conveyed through
  outline rules without rendering decorative dot markers.
- `understanding-action-card.tsx`: verify dismissing the review-complete notice
  stores an event-scoped preference and keeps the notice hidden after remount or
  page refresh without affecting another event.
- Brief notice components: verify success, warning, pending-review, and
  change-request states retain the same editorial structure while using their
  semantic tone.
- `editor-shell.tsx` and `brief-understanding-document.tsx`: verify edit,
  save/cancel, and chapter-confirmation icon actions remain accessible and
  operate from the section heading without restoring the old footer row.
- `understanding-view.tsx`: verify the ellipsis menu exposes Share, Download as
  PDF, and Download as DOCX; Share uses the native share sheet with a clipboard
  fallback, while downloads call the existing export mutation.
- `document-outline.tsx`: verify optional chapter icons render only on parent
  titles and never appear on nested subsection links.
- `brief-understanding-provenance.tsx`: verify source trails start collapsed and
  toggle their metadata independently for each interpreted section.
- `understanding-field-list.tsx`: verify the two-column mode preserves every
  populated field and falls back responsively while stacked narrative sections
  retain their separators.
- `understanding-field-list.tsx`: verify nested object collections inherit the
  responsive grid, short facts pair across columns, and arrays plus semantic
  narrative fields span the full grid without adding card containers.
- `brief-understanding-document.tsx`: verify every chapter accordion header uses
  the `paper-2` surface in both expanded and collapsed states.
- `brief-understanding-document.tsx` and `animations.css`: verify chapter
  content uses the Collapsible height variable for open/close motion and
  disables that motion when the user prefers reduced movement.
- `brief-understanding-document.tsx`: verify opening a chapter directly or from
  an outline subsection leaves exactly one chapter expanded.
- `editor-shell.tsx` and `brief-understanding-document.tsx`: verify entering
  section edit mode hides the chapter-confirm action until save or cancel and
  applies `text-sm` editor typography to values and placeholders.
- These are net-new presentation and hierarchy expectations. Per repository
  policy, they remain unwritten until the owner reviews this list.

### Concept Overview sidebar link & exact active-state matching
- **Where:** `client/apps/eventorch-app/src/modules/events/lib/event-navigation.ts`
  (`isNavigationPathActive` with the new `exact` flag; `EVENT_LIFECYCLE_NAVIGATION`
  concept "overview" section) and its use in
  `_views/dashboards/shared/event-sidebar.tsx`.
- **Behavior:** `isNavigationPathActive(pathname, href, exact=true)` must match
  only the exact path, not child routes; with `exact` false/omitted it still
  prefix-matches. The Concept Overview section (href `/events/:id/concept`,
  `exact: true`) must be active only on the concept root and NOT on
  `/concept/brief` etc., and the breadcrumb `.find` must still resolve the real
  child section rather than Overview on those subpages.
- **Why it matters:** Overview's href is a prefix of every sibling concept
  route, so without exact matching it would light up on every concept page and
  hijack the breadcrumb trail.

### Stakeholder card rendering in the Understanding document
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/dashboards/stakeholders-understanding-view.tsx`,
  branched on `section.key === 'stakeholders'` in `brief-understanding-document.tsx`.
- **Behavior to cover:**
  - Each stakeholder renders as its own card, so N stakeholders produce N cards
    (the run-together grid this replaced had no boundary between entries).
  - The "Decision maker" badge appears for a boolean `true` AND for the string
    forms the extractor emits (`"Yes"`, `"true"`), and does NOT appear for
    `false`/absent.
  - Fields not promoted into the header (involvement, notes, and any
    unexpected extractor key) still render in the card body rather than being
    silently dropped.
  - Naming drift is tolerated: a stakeholder keyed `name` instead of `role`, or
    with no organisation, still renders a sensible header (falling back to
    `Stakeholder N` when neither is present).
- **Why it matters:** stakeholders arrive as untyped `Record<string, unknown>`
  bags, so the header-promotion logic is guessing at keys by convention. A
  schema change upstream should fail a test rather than silently hide who can
  approve — the decision-maker distinction is the whole point of the section.
- **Added:** 2026-08-02, during `feature/concept-guided-workflow`.

### Executive summary identity card
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/dashboards/event-identity-understanding-view.tsx`,
  branched on `section.key === 'eventIdentity'` in `brief-understanding-document.tsx`.
- **Behavior to cover:**
  - `formatDates` collapses a multi-entry ISO date array into a single range
    (earliest to latest), renders a one-entry array as a single date, and passes
    non-ISO free text through unchanged rather than mangling it.
  - Fields the brief never captured render the amber "Not captured" affordance
    instead of being omitted.
  - The event sub type renders once — as the header badge when present, and as
    a "Not captured" grid fact only when absent (never both).
- **Why it matters:** the identity card is the first thing a planner reads, and
  `dates` is the one field where the extractor's array shape can silently
  mislead (a 3-day event showing only its first day). The de-duplication rule is
  easy to regress into showing the sub type twice.
- **Added:** 2026-08-02, during `feature/concept-guided-workflow`.

### Objectives card rendering
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/dashboards/objectives-understanding-view.tsx`,
  branched on `section.key === 'objectives'` in `brief-understanding-document.tsx`.
- **Behavior to cover:**
  - KPIs render as a numbered set whose count matches the `kpis` array, and the
    `KPIs (n)` label agrees with the number of items rendered.
  - Empty/absent `secondaryObjectives`, `kpis` and `successCriteria` collapse
    their blocks entirely rather than rendering an empty labelled section.
  - Keys outside the known four (`primaryObjective`, `secondaryObjectives`,
    `kpis`, `successCriteria`) still render through the fallback field list.
  - Blank-string and whitespace-only entries in the list fields are dropped
    rather than rendering as empty numbered rows.
- **Why it matters:** the KPI count is the section's whole point — a planner
  reads it as "6 measurable targets". A filtering bug that silently drops one
  would misstate what the event is judged against, and the frontend types this
  section as an untyped bag so the compiler will not catch a shape change.
- **Added:** 2026-08-02, during `feature/concept-guided-workflow`.

### Generic section card presentation
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/dashboards/section-understanding-card.tsx`,
  the default branch in `brief-understanding-document.tsx` (all sections except
  identity, objectives, audience and stakeholders).
- **Behavior to cover:**
  - Boolean fields render as checklist rows for BOTH `true` and `false` — a
    `false` requirement must still appear (unticked), not be hidden. This is the
    subtle one: `hasValue` treats `false` as absent, so the component reads
    booleans from the raw object rather than the filtered entries.
  - `requirementLabel` strips the leading verb (`requiresStage` → "Stage",
    `hasWaitlist` → "Waitlist") without mangling keys that lack one.
  - ISO date strings and numeric strings are NOT treated as narrative — they
    fall through to `UnderstandingFieldList` so they get the app's date/number
    formatting ("Jan 15, 2027", "1,400") rather than raw values.
  - String arrays render as chips; mixed or non-string arrays fall through to
    the field list instead of rendering partial chips.
- **Why it matters:** this one component now renders ~10 brief sections, so a
  regression here degrades most of the document at once. The `false`-boolean
  case is the highest risk: silently hiding unmet requirements would tell a
  planner the event needs nothing it hasn't already ticked.
- **Added:** 2026-08-02, during `feature/concept-guided-workflow`.

### Toast feedback channel and shared confirmation dialog
- **Where:** `client/apps/eventorch-app/src/lib/tools/feedback.ts`,
  `client/packages/ui/src/components/confirm-dialog.tsx`,
  `app/providers.tsx` (Toaster mount), and the converted client-contact flow
  (`client-contact-row.tsx`, `client-contacts-tab.tsx`,
  `client-contact-quick-add.tsx`, `client-contact-dialog.tsx`).
- **Behavior to cover:**
  - The Toaster is mounted exactly once and inside ThemeProvider. Before this
    change it was mounted nowhere, so every `toast()` call in the app was a
    silent no-op — a regression here would silently swallow ALL feedback.
  - `feedback.error` surfaces the backend's own message via
    `getApiErrorMessage`, falling back to the supplied text only when the error
    carries no message.
  - Every mutation in the client-contact flow reports BOTH outcomes: remove,
    revoke, grant portal access, update, add, and the two-step governance
    create→send chain (where a send failure after a successful create must be
    reported, since a real approval record exists but was not delivered).
  - Destructive actions (remove contact, revoke portal access) do not mutate
    until the ConfirmDialog is confirmed; cancelling leaves state untouched.
  - Field validation ("Enter a valid email address") stays inline in
    ClientContactDialog rather than becoming a toast.
- **Why it matters:** this is the app-wide feedback contract. The rule is that
  no action completes silently, and the highest-risk regression is the inverse
  of the bug just fixed — an unmounted Toaster makes every toast disappear with
  no error anywhere.
- **Rollout (2026-08-03):** the pattern now covers the whole app — coordination
  dialogs, concept/lifecycle gates, planning, collaboration, control,
  culmination and brief intake. ~30 files converted; `getApiErrorMessage` now
  survives only in `understanding-view.tsx`, deliberately, for the query-failure
  empty state.
- **Deliberately left inline:** react-hook-form root errors on login/register
  (must persist while the user retypes), field validation, query-failure empty
  states, and explanatory `<Alert>` guidance in the convert-open-item modals.
- **Added:** 2026-08-03, during `feature/concept-guided-workflow`.

### Access token TTL and refresh rotation
- **Where:** `server/src/main/resources/application-local.yml`,
  `application-prod.yml`, `JsonWebTokenService`, and the existing
  `AuthenticationTokenService.refresh` / `/authentication/refresh` endpoint.
- **Behavior to cover:**
  - A freshly minted access token reports `expiresIn == 3600`.
  - `refresh` returns a NEW refresh token (rotation), and replaying the old one
    is rejected with 401 — verified manually, but nothing pins it.
  - The frontend derives cookie `maxAge` from the backend's `expiresIn` rather
    than a hardcoded constant, so a TTL change needs no frontend edit.
- **Why it matters:** the access token is a bearer credential that cannot be
  revoked before expiry, so its TTL is the blast radius of a leak. Rotation
  plus old-token rejection is what limits refresh-token replay; a regression
  there would be silent.
- **Added:** 2026-08-03, during `feature/concept-guided-workflow`.

### Silent session refresh on page reload after access-token expiry
- **Where:** `apps/eventorch-app/app/api/auth/token/route.ts` (now attempts
  `runRefresh()` before declaring the session dead) and
  `app/api/auth/refresh/route.ts` (refresh logic extracted into an exported
  `runRefresh()` so the token route can reuse it).
- **Behavior to cover:**
  - With ONLY the refresh cookie present (access + meta cookies expired and
    dropped by the browser), `GET /api/auth/token` returns 200 with a fresh
    access token and re-sets all three cookies — it must NOT return 401.
  - With no refresh cookie at all, it still returns 401 and clears cookies.
  - A meta cookie that fails signature verification falls back to refresh when
    a refresh cookie exists, rather than logging the user out.
  - End-to-end: reloading an authenticated page after the access token expires
    stays on that page instead of redirecting to /login.
- **Why it matters:** this was a real logout-on-reload bug. The route treated a
  missing access token as "logged out" and, worse, actively cleared the
  still-valid refresh cookie on its way out — so every session died one hour
  after login and the refresh token was never spent. It is invisible in tests
  that only exercise the happy path with all cookies present.
- **Added:** 2026-08-03, during `feature/concept-guided-workflow`.
## 2026-08-04 — Concept Overview approval dossier

- `concept-workflow-view.tsx`: verify the page renders one primary next action,
  the seven ordered checkpoint rows, derived readiness progress, governance
  statuses, and the blocker/aligned notice from the existing Concept queries.
  This protects the new approval-dossier hierarchy without duplicating the
  detail-page forms on the Overview.
- `concept-workflow-model.ts`: verify the commercial-boundary checkpoint routes
  to `/concept/commercial` and internal review routes to `/concept/approval`.
  This matters because the Overview's primary action must land on the domain
  surface that actually owns the decision.
- These are net-new presentation and routing expectations. Per repository
  policy, they remain unwritten until the owner reviews this list.

## 2026-08-04 — Open Questions decision workspace

- `open-questions-view.tsx`: verify loading, query failure, no-questions, and
  populated states preserve the Brief connection and expose one clear next
  action. This protects the complete page journey rather than only its happy
  path.
- `open-items-panel.tsx`: verify the workspace appearance defaults to the
  needs-action queue, filters all and resolved decisions correctly, and keeps
  the questions in one grouped surface. This protects the queue hierarchy and
  prevents the previous stack of competing cards from returning.
- `planning-issue-escalation-flow.tsx`: verify a missing client contact opens
  the contact detour and returns with the new contact selected; confirmation
  names the recipient; dispatch failure stays on confirmation; and success
  ends in a dismissible acknowledgement. This protects the full external
  request lifecycle.
- `understanding-action-card.tsx`: verify Brief drift contradictions collapse
  into one count notice with a working Open Questions link while local
  assumptions and intra-document contradictions retain their direct actions.
  This prevents the Brief from duplicating the decision queue.
- These are net-new workflow and presentation expectations. Per repository
  policy, they remain unwritten until the owner reviews this list.

## 2026-08-04 — Concept Budget Estimate authority workflow

- `concept-commercial-guardrail.tsx`: verify the loading, read failure/retry,
  missing-currency prerequisite, read-only permission, Concept-locked, draft,
  and confirmed states. This protects the entire authority journey instead of
  only the editable happy path.
- `concept-commercial-guardrail.tsx`: verify a maximum below the Brief's
  working target is rejected before submission, valid values calculate
  headroom, and saving persists before confirming. This matters because the
  backend rejects target-above-ceiling records and the UI previously described
  that invalid state as acceptable.
- `concept-commercial-guardrail.tsx`: verify save or confirm failures leave the
  confirmation dialog open with the entered values intact. This protects retry
  without forcing the planner to reconstruct the commercial decision.
- `commercial-authority-summary.tsx`: verify confirmed target, ceiling,
  headroom, assumptions, and confirmation time render as one record; amendment
  is available only with commercial authority and disappears when Concept is
  locked.
- `useReopenCommercialGuardrailMutation`: verify reopening invalidates the
  commercial workspace, guardrail, and Concept-readiness queries so every
  projection returns to draft together.
- These are net-new workflow and presentation expectations. Per repository
  policy, they remain unwritten until the owner reviews this list.

## 2026-08-04 — Concept Approval governance journey

- `concept-approval-pipeline.tsx`: verify incomplete, internally pending,
  client pending, client changes-requested/rejected, reopened, and locked
  states derive one consistent next decision and never repeat client approval
  inside the preparation checklist. This protects the new single-dossier
  hierarchy.
- `concept-review.service.ts` and `internal-review-step.tsx`: verify a successful
  response with no review data becomes the valid not-requested state, only the
  assigned reviewer can decide, changed snapshots require a fresh review, and
  a locked client baseline presents the earlier internal sign-off as audit
  evidence instead of an active blocker.
- `client-approval-request-flow.tsx`: verify the recipient, missing-contact
  detour, optional request details, exact-recipient confirmation, failure retry,
  and acknowledged success steps. This protects the full external request
  lifecycle and its explicit state machine.
- `client-approval-gate.tsx`: verify all selected recipients are shown
  individually while pending, any rejection/change request settles visibly,
  approved packages use the frozen snapshot, withdrawal requires confirmation,
  and reopening exposes Coordination impact before unlocking Concept.
- These are net-new workflow and presentation expectations. Per repository
  policy, they remain unwritten until the owner reviews this list.

### Frozen Concept package review document

- `concept-summary-preview.tsx`: verify long objective text and targets wrap
  without horizontal overflow; strategic foundation, experience principles,
  audience, success, scope, controls, assumptions, resolved questions, and
  commercial authority render only when present. This protects the complete
  frozen decision record across old and newly generated snapshots.
- `concept-summary-preview.tsx` and `AppDialog`: verify the document remains
  readable without horizontal scrolling at desktop, compact desktop, and
  mobile widths in both themes. This prevents the cramped card matrix and
  viewport-width overflow from returning.
- `concept-approval-pipeline.tsx`: verify the hero's Assign reviewer action
  scrolls to, focuses, and opens the real reviewer selector while other hero
  actions retain their destination links.
- These are net-new interaction and presentation expectations. Per repository
  policy, they remain unwritten until the owner reviews this list.

### Approved Concept to Coordination handoff

- `ConceptCoordinationHandoverService` and `ConceptLockOnApprovalListener`:
  verify client approval locks and completes Concept, starts Coordination, and
  initializes exactly one Coordination plan and commercial budget from the
  confirmed guardrail ceiling. Repeat delivery of the approval event must stay
  idempotent and must not create delivery packages.
- `V133__repair_approved_concept_handoffs.sql`: verify previously locked events
  are advanced without overwriting later lifecycle states, and missing
  Coordination roots are created only for confirmed guardrails.
- `event-overview-view.tsx`: verify a completed Concept reports a 100% handover,
  the current stage follows persisted stage states, and the next action uses
  the current stage's canonical readiness checks with an event-scoped route.
- These are net-new lifecycle and presentation expectations. Per repository
  policy, they remain unwritten until the owner reviews this list.

### Events portfolio workspace

- `event-list.tsx`: verify active, Concept, Coordination, next-event, and
  cancelled summaries derive from the portfolio without counting cancelled
  work as active. This protects the executive orientation strip.
- `event-list.tsx`: verify search and lifecycle filtering produce the correct
  event rows, filtered-empty offers Clear filters, true-empty offers Create
  event, and request failure keeps a working retry action.
- `event-list.tsx`, `upcoming-events.tsx`, `needs-attention-widget.tsx`, and
  `open-items-widget.tsx`: verify the loading, populated, and all-clear states
  keep their hierarchy at desktop and mobile widths.
- These are net-new workflow and presentation expectations. Per repository
  policy, they remain unwritten until the owner reviews this list.

### Coordination Master Plan portfolio and entry journey

- `master-plan-view.tsx`: verify authorised, available, allocated, and
  committed values render from the ADR-020 position, loading does not show
  false zeroes, request failure retries, and missing Concept authority offers
  the Budget Estimate prerequisite.
- `delivery-package-board.tsx`: verify empty, loading, populated, and archived
  portfolios; owner, health, delivery, allocation and evidence rollups; and
  direct routing into the persistent package workspace. Legacy `packageId`
  query links should forward to the same route.
- `delivery-package-blueprint-panel.tsx` and
  `create-delivery-package-dialog.tsx`: verify templates remain review-first,
  existing templates show Added or Complete setup correctly, custom creation
  remains available, validation preserves the draft on failure, and successful
  creation refreshes the package portfolio and commercial position.
- `master-plan-view.tsx`: verify baseline approval only appears after packages
  exist, respects permission/readiness, and activity changes from the compact
  empty state to the five most recent package audit entries.
- These are net-new workflow and presentation expectations. Per repository
  policy, they remain unwritten until the owner reviews this list.

### Delivery package modal responsive containment

- `create-delivery-package-dialog.tsx`: verify Overview, Budget & delivery, and
  Tasks & outputs stay inside the dialog without horizontal overlap at compact
  desktop and mobile widths; long delivery-strategy and budget-treatment values
  should truncate or wrap within their own controls rather than collide.
- These are net-new responsive expectations. Per repository policy, they remain
  unwritten until the owner reviews this list.

### Provider service edit path

- `PackageDeliveryService.updateEngagement`: verify a planner can correct name,
  brief, estimate, and target delivery date on an existing service without its
  `lifecycleStatus`, `providerId`, or `selectedProposalId` changing, and that a
  `SERVICE_ENGAGEMENT_UPDATED` audit entry is recorded.
- `PackageDeliveryService.updateEngagement`: verify editing is refused with
  `IllegalStateException` once the engagement is `CLOSED` or `CANCELLED` —
  terminal procurement history must not be rewritable.
- `PackageDeliveryService.validateEstimateAgainstPackage`: verify the update
  path excludes the edited engagement's own stored amount from the package
  ceiling sum. This is the regression that matters most: without the exclusion
  the service double-counts itself, so re-saving an unchanged estimate — or
  even lowering it — is wrongly rejected as over budget.
- `PackageDeliveryController`: verify `PATCH .../service-engagements/{id}`
  enforces `MANAGE_ASSIGNED_DELIVERY` and does not collide with the existing
  `PATCH .../service-engagements/{id}/status` route.
- `edit-provider-service-dialog.tsx`: verify the dialog reloads the selected
  service's current values each time it opens, blocks submission on blank name
  or brief and on a negative estimate, and keeps the planner on the form with a
  toast when the mutation fails.
- `delivery-package-workspace-dialog.tsx`: verify the Edit service action is
  hidden for terminal (closed/cancelled) services and hidden without
  `MANAGE_ASSIGNED_DELIVERY` permission.
- These are net-new expectations. Per repository policy, they remain unwritten
  until the owner reviews this list.

### Provisional vs real package dates are never conflated
- **Where:** `package-planning-model.ts` (`buildPackagePlanningModel`) and
  `client/packages/ui/src/lib/gantt/gantt.tsx` (`dateRangeLabel`, `task_class`).
- **Behavior to cover:** a package with no `targetStartDate` appears in
  `provisionalPackageIds`, receives `provisional: true`, renders the
  "Not scheduled" label instead of a date range, and carries the
  `eo-dhtmlx-task-provisional` class; a package with real dates does none of
  these. Placeholder starts are measured from the supplied `eventDate`, not
  from `now` — pass an event date months away and assert the placeholder lands
  near the event rather than near the current date. With no event date supplied,
  the model falls back to the earliest real start and then to `now` without
  throwing.
- **Why it matters:** this is the exact defect found on the live Access Bank
  event — 4 of 5 packages had no dates, yet the timeline drew all five as
  confident bars in the current month for an event 7 months away. The failure is
  silent and reads as a complete schedule, which is worse than an empty state.
- **Added:** 2026-08-04, during `refactor/modern-dashboard-shell`.

### Implausible package dates are surfaced, not silently drawn
- **Where:** `package-planning-model.ts` (`isImplausibleSchedule`) and
  `planning-status-bar.tsx`.
- **Behavior to cover:** a package starting more than
  `SCHEDULE_SANITY_LEAD_DAYS` before the event lands in
  `implausiblePackageIds` and the status bar renders its warning notice;
  a package inside the window does not. No event date means no flag (the check
  cannot be evaluated) rather than flagging everything.
- **Why it matters:** the live event carries a PRE_EVENT package dated ~7 months
  early, which is almost certainly bad seed data. Without the flag the timeline
  presents it as a deliberate plan.
- **Added:** 2026-08-04, during `refactor/modern-dashboard-shell`.

### Planning status bar states the plan honestly and gives one next action
- **Where:** `planning-status-bar.tsx`.
- **Behavior to cover:** all packages unscheduled yields the "No package has
  agreed dates yet" guidance; a partial count yields "N of M"; fully scheduled
  with zero dependencies yields the link-the-packages guidance; scheduled with
  dependencies yields the mapped-dependencies summary including critical count.
  Guidance priority is dates first, then dependencies.
- **Why it matters:** this is the page's decision surface. If its ordering
  regresses, the planner is pointed at sequencing before the dates that
  sequencing depends on.
- **Added:** 2026-08-04, during `refactor/modern-dashboard-shell`.

### Timeline granularity scales with the plan span
- **Where:** `package-planning-workspace.tsx` (`timelineGranularity`).
- **Behavior to cover:** a span over 240 days resolves to `month`, over 60 days
  to `week`, otherwise `day`.
- **Why it matters:** anchoring placeholders to a distant event date widened the
  range to months. At the previously hardcoded `day` scale the bars rendered far
  outside the visible window and the planner saw empty rows with no explanation.
- **Added:** 2026-08-04, during `refactor/modern-dashboard-shell`.

### Timeline workspace covers loading, error, and missing-prerequisite states
- **Where:** `package-planning-workspace.tsx`.
- **Behavior to cover:** the loading state renders skeletons; a failed workspace
  query renders the error state with a working retry that refetches; an event
  with no packages renders the shared `Empty` with a route to the package board;
  the inspector is reachable at `sm` and above.
- **Why it matters:** the error state did not exist before — a failed load left
  the planner on a blank canvas. It proved its value immediately by catching a
  real backend 500 during verification.
- **Added:** 2026-08-04, during `refactor/modern-dashboard-shell`.

### Big Idea columns are planner-resizable and persist the split
- **Where:** `big-idea-view.tsx` (`ResizablePanelGroup`).
- **Behavior to cover:** the proposition and objectives render as two panels
  separated by a drag handle; the handle is keyboard-operable; panels honour
  their `minSize` floors (35 / 22) so neither column can be collapsed to
  nothing; the chosen split is written under `autoSaveId`
  `concept-big-idea-split` and restored on remount; when the plan has no
  `planId` the objectives panel and its handle are absent and the proposition
  occupies the full width. Critically: expanding a Strategic Foundation
  accordion in the left panel must NOT change the rendered height of the
  objectives card — the left column grows freely down the page while the card
  keeps its own content height and sticks in place. The card must have no
  internal scrollbar.
- **Why it matters:** the previous fixed 8/4 grid forced one reading balance on
  every planner. The sticky behavior is unusually fragile here and is the real
  regression risk: react-resizable-panels sets `height: 100%` and
  `overflow: hidden` inline on the group and `overflow: hidden` on each panel,
  which no Tailwind class can override — they are cleared via the `style` prop.
  Any change dropping those overrides, switching the group back to
  `items-start`, or removing `self-start` from the card breaks sticky silently
  (it renders fine, it just never sticks) or makes the card stretch again.
  `top-18` is also coupled to the shell's `h-14` sticky header.
- **Added:** 2026-08-04, during `refactor/modern-dashboard-shell`.

### H1 headings render in the sans typeface
- **Where:** `page-header.tsx` and the standalone `h1`s across the three apps.
- **Behavior to cover:** `PageHeader` renders its title as an `h1` carrying
  `font-sans`, and a caller-supplied `className` can still override it via
  `cn()`; the serif family remains on the italic wordmark elements, which are
  not headings.
- **Why it matters:** the sans/serif split was applied across ~45 call sites by
  a scripted sweep. A regression would most likely reappear one file at a time,
  and the wordmark is the one place where `font-serif` is still correct.
- **Added:** 2026-08-04, during `refactor/modern-dashboard-shell`.

### Client-approval concept lock persists independently of the Coordination hand-off
- **Where:** `ConceptLockOnApprovalListener`, `ConceptCoordinationHandoverListener`,
  `ConceptCoordinationHandoverService`, `TenantContext.runAsOrganization`.
- **Behavior to cover:**
  1. On an EVENT_PLAN approval decided through the **client portal** (no tenant
     in the request), the concept is locked (`concept_locked_at` set, a
     `CONCEPT_LOCKED` activity recorded) **and** Coordination is initialised
     (plan + budget created) — end to end.
  2. If the hand-off step throws, the **lock still persists** (separate
     transactions / separate listeners): the concept is locked even though
     Coordination did not open, and only the hand-off publication is left
     incomplete for retry.
  3. `TenantContext.runAsOrganization` sets the org for the duration of the
     action and restores the previous value afterwards, including when the
     action throws.
- **Why it matters:** this is the root-cause fix for approved-but-unlocked
  concepts. The old single-listener design ran lock + hand-off in one
  `AFTER_COMMIT` transaction, and the hand-off's tenant-scoped lookup threw
  "Tenant context not resolved" on every client-portal approval, silently
  rolling back the lock. Regressions here reintroduce the exact production bug.
- **Added:** 2026-08-05, during `refactor/modern-dashboard-shell`.

### Brief-confirmation budget seed runs under the event's organization
- **Where:** `BudgetSeedOnConfirmListener`.
- **Behavior to cover:** on `UnderstandingConfirmedEvent` triggered by a
  **client** confirming the brief through a tokenised link (no tenant in the
  request), `BudgetService.syncFromEventPlanningFields` runs under the event's
  own organization (resolved tenant-free) rather than throwing "Tenant context
  not resolved".
- **Why it matters:** identical root cause to the concept lock; this listener
  failed the same way on every client-driven confirmation.
- **Added:** 2026-08-05, during `refactor/modern-dashboard-shell`.

### A Delivery Lead governs work items but never the Concept
- **Where:** `EventPermissions.canUpdateWorkItem` / `grantsEventAction`.
- **Behavior to cover:** `DELIVERY_LEAD` may update **any** work item
  (`canUpdateWorkItem` true, gated on MANAGE_ASSIGNED_DELIVERY), a COLLABORATOR
  only their own, **and** `DELIVERY_LEAD` is still denied `EDIT_CONCEPT`
  (guards against re-granting concept authority). The first two are covered by
  the existing `EventPermissionsWorkItemTest`; the EDIT_CONCEPT-denied guard is
  the net-new one.
- **Why it matters:** the work-item gate was moved off concept-editing
  authority onto delivery authority to resolve a half-migrated RBAC
  contradiction. A regression could silently re-couple the two, granting
  Delivery Leads concept-editing rights.
- **Added:** 2026-08-05, during `refactor/modern-dashboard-shell`.

---

## Slice 1 — Service Workspace (2026-08-06, branch `feature/coordination-service-workspace`)

### `RfpWorkingPanel` renders identically from both callers
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/rfp-builder/rfp-working-panel.tsx`.
- **Behavior to cover:** given the same `need` / `rfp` / `canManage` / `pending`
  props, the panel renders the same sourcing UI (RFP status band, shortlist,
  proposal comparison + Recommend/Award) regardless of which surface hosts it;
  each `on*` callback fires on the right control; `showIdentity` toggles the
  `ServiceIdentityHeader` (default true for Vendors, false for the Workspace).
- **Why it matters:** the panel is the single source of truth for the RFP UI
  shared by Vendors and the Service Workspace — a regression that diverges the
  two, or mis-wires a callback, silently breaks one surface while the other looks
  fine. This is the DRY guarantee the extraction exists to protect.

### `ServiceWorkspaceView` state matrix
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/service-workspace-view.tsx`.
- **Behavior to cover:** loading (skeletons), error + retry (refetches both
  queries), not-found (unknown `serviceId` → EmptyState back to Services),
  populated (identity + rail + sourcing panel + deliverables), cancelled
  engagement (neutral notice, no sourcing/deliverable actions), and read-only
  (no action controls without `GOVERN_COORDINATION`).
- **Why it matters:** the workspace is the spine every later slice docks into;
  its non-happy states (not-found, cancelled, read-only) are the ones most likely
  to regress unnoticed because the happy path dominates manual testing.

### `buildLifecycleStages` status → rail projection
- **Where:** `service-workspace-view.tsx` (`buildLifecycleStages` / `stageDetail`).
- **Behavior to cover:** each `ServiceEngagementStatus` maps to the correct
  reached rail index and done/current/upcoming states; the "estimated bump"
  (a non-null `estimatedAmount` nudges reached to at least Estimated even at
  `NEED_IDENTIFIED`); the current stage's detail line pulls live RFP/status text;
  `CANCELLED` is handled without mis-marking later stages.
- **Why it matters:** this is the projection that turns 13 raw engagement states
  into the 7 planner-facing stages; an off-by-one or a wrong bump mislabels where
  a service actually stands — the workspace's core claim.

### Deep-link routing carries `serviceId`
- **Where:** `services-view.tsx` (`workspaceHref`) and `rfp-builder/vendors-view.tsx`
  ("Open service workspace" affordance).
- **Behavior to cover:** the Services row action builds
  `/events/{eventId}/coordination/services/{engagementId}` (gated on
  `GOVERN_COORDINATION`), and the Vendors affordance builds the identical route
  for the selected need.
- **Why it matters:** the whole point of the slice is collapsing the four-screen
  scatter into one per-service surface; a broken href silently reinstates the
  dead-end the slice removes.
## Coordination Foundation — package assignment visibility (2026-08-09)

### My Work includes every actionable package assignment
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/collaboration/my-work-view.tsx`.
- **Behavior to cover:** an authenticated team member sees a package in My
  Work when assigned ACCOUNTABLE, RESPONSIBLE, CONTRIBUTOR, or REVIEWER;
  OBSERVER assignments do not create an actionable My Work entry; each entry
  displays the assignment meaning and links to the package workspace.
- **Why it matters:** package ownership is broader than the accountable owner.
  If My Work only shows ACCOUNTABLE assignments, contributors and reviewers
  cannot discover their responsibilities from their personal entry point.

### Package delivery team assignment surface
- **Where:** `package-assignment-panel.tsx` and
  `delivery-package-workspace-dialog.tsx`.
- **Behavior to cover:** the package workspace lists current non-accountable
  assignments, lets an authorised planner add RESPONSIBLE, CONTRIBUTOR,
  REVIEWER, or OBSERVER assignments, and hides the assignment form from a
  read-only viewer; the server remains the authority for the mutation.
- **Why it matters:** the shared package workspace must make the collaboration
  structure visible instead of exposing only a single package-owner selector.
## Coordination authority CTA audit — 2026-08-10

### Dependency workspace hides mutation controls for viewers

- **Where:** `package-planning-workspace.tsx`
- **Behavior:** a planner without `MANAGE_DEPENDENCIES` can see the graph,
  existing dependencies, and suggestions, but cannot see Add dependency,
  Satisfy, or suggestion-acceptance controls; the read-only explanation is
  visible instead.
- **Why it matters:** disabled mutation buttons still advertise an action the
  planner is not allowed to perform and make authority feel inconsistent.

### Master Plan hides package creation for viewers

- **Where:** `master-plan-view.tsx`, `delivery-package-board.tsx`
- **Behavior:** a planner without package-creation authority does not see Add
  package or Choose a starting point controls; an empty portfolio explains
  who owns creation.
- **Why it matters:** package creation is an event-wide planning authority,
  not a package assignment privilege.
## Package attention and readiness — 2026-08-10

### Package attention derives from task outcomes

- **Where:** `CoordinationCommercialWorkspaceResponse`,
  `package-attention-panel.tsx`
- **Behavior:** package tasks produce complete, in-progress, blocked, and
  unassigned counts; open tasks show their reason and assignee; the next action
  explains whether the planner must resolve a blocker, assign work, or keep
  delivery moving.
- **Why it matters:** the package workspace must be a coordination control
  centre, not separate task and output lists with no interpretation.

### Blocked package task changes effective package health

- **Where:** `CoordinationCommercialWorkspaceResponse`
- **Behavior:** any active blocked package task projects effective package
  health as `BLOCKED`; changing the task back to an active state removes the
  task-derived block without overwriting deliberate manual `AT_RISK` health.
- **Why it matters:** a blocked responsibility must be visible at the outcome
  boundary immediately.

### Accountable planner receives a blocked-task notification

- **Where:** `EventCollaborationService.updateTask`
- **Behavior:** the first transition of a package task into `BLOCKED` creates a
  notification for the package's active ACCOUNTABLE assignment; repeated edits
  while already blocked do not spam the planner.
- **Why it matters:** the accountable person must be alerted, not required to
  discover every blocked task by opening every package.

### Attention action reassigns or resumes the same task

- **Where:** `PackageAttentionPanel`, `EditPackageTaskDialog`
- **Behavior:** the accountable planner can open a blocked task from the
  package attention list, change its assignee/status/reason/due date, and see
  the package query refresh after save.
- **Why it matters:** the attention view must lead to a decision and recovery,
  not stop at reporting a problem.
## Archived package isolation — 2026-08-10

### Archive removes package tasks from My Work

- **Where:** `DeliveryPackageCommandService.cancel`,
  `EventCollaborationService.listMyWork`
- **Behavior:** cancelling a package changes every attached task, including
  completed tasks, to `CANCELLED`; My Work also excludes package tasks whose
  parent package is already cancelled.
- **Why it matters:** archived package responsibilities must not remain active
  personal work, including records created before the cascade fix.

### Archived packages do not expose live children

- **Where:** `CoordinationCommercialQueryService.packageView`,
  `package-workspace-page.tsx`
- **Behavior:** archived package projections contain no active assignments,
  allocations, provider engagements, deliverables, or tasks; direct navigation
  renders an archive summary and sends the planner back to Master Plan.
- **Why it matters:** archive is a boundary between operational work and
  deliberate historical review.
## Seeded planning team — 2026-08-10

### Seed creates and authenticates all 20 planning identities

- **Where:** `seed-concept-ready-event.sh`,
  `seed-real-lifecycle-event-foundation.sql`
- **Behavior:** a lifecycle seed creates or repairs 20 planner users with the
  default password, active organization membership, event-team membership,
  functional title, and supported event role; every account must authenticate
  before the lifecycle seed continues.
- **Why it matters:** browser collaboration testing is invalid if the team
  roster cannot represent real people with independent logins.
## Expanded seeded planning team — 2026-08-10

### Seed remains idempotent with 30 planners

- **Where:** `seed-concept-ready-event.sh`,
  `seed-real-lifecycle-event-foundation.sql`
- **Behavior:** rerunning the lifecycle seed repairs or creates all 30 local
  planner identities and event-team memberships without duplicates, and every
  account can authenticate with the configured default password.
- **Why it matters:** the collaboration test team must remain stable as the
  seeded event grows beyond the original 20-person fixture.
## Package-team responsibility boundary — 2026-08-10

### Package membership migration preserves one active authority

- **Where:** `V138__package_team_membership.sql`
- **Behavior:** existing package assignments become package-team memberships;
  duplicate active roles for one person are ended in authority order; one active
  membership per person/package and one active Accountable member are enforced.
- **Why it matters:** existing production data must migrate without leaving an
  ambiguous or invalid package team.

### Package work cannot escape its package team

- **Where:** `PackageDeliveryService`, `EventCollaborationService`
- **Behavior:** task creation, task reassignment, and deliverable ownership
  reject event-team members who are not active Accountable, Responsible, or
  Contributor members of the same package; Reviewer and Observer are rejected.
- **Why it matters:** event membership is availability, not package responsibility.

### Package-team authority is narrow and consistent

- **Where:** `EventPermissions`, `event-authorization.ts`
- **Behavior:** Lead Planner, Delivery Lead, and package Accountable can manage
  package membership; Responsible can coordinate package delivery; Contributor
  can update assigned work but cannot mutate the package generally; Reviewer
  and Observer remain non-executing.
- **Why it matters:** visible actions and server authorization must describe the
  same professional responsibility model.

### Package team editor captures responsibility

- **Where:** `package-team-panel.tsx`, `delivery-package-workspace-dialog.tsx`
- **Behavior:** package members show their authority and explicit responsibility;
  selecting an existing person edits that one membership; the duplicate owner
  selector is absent; task controls list only executable package members.
- **Why it matters:** planners need one understandable place to establish who
  does what before assigning work.

## Coordination journey repair — browser test pass (2026-08-10, refactor/coordination-package-operating-model)

### canUpdateTask must open a session for its self-invoked package check

- **Where:** `EventPermissions.canUpdateTask`.
- **Behavior to cover:** a package-scoped member (Accountable/Responsible/
  Contributor) updating a package task assigned to a *different* teammate is
  allowed and returns 200 — it must NOT 500. Regression: `canUpdateTask`
  self-invokes `canPackageAction`, which reads through a raw-EntityManager port;
  without `@Transactional(readOnly=true)` on `canUpdateTask`, `open-in-view:false`
  leaves no session and the call threw an unmapped 500 that also rolled back the
  task write. Cover: (a) Accountable edits a Contributor-owned task → 200 and the
  change persists; (b) the assignee editing their own task still short-circuits
  (no package lookup); (c) Lead/Delivery Lead still short-circuit on
  MANAGE_ASSIGNED_DELIVERY.
- **Why it matters:** editing/reassigning/completing a teammate's package task is
  a core accountable-coordinator capability; it was completely broken (opaque 500)
  for the exact role meant to do it.

### Archived (CANCELLED)/CLOSED packages reject every operational mutation

- **Where:** `DeliveryPackageCommandService` (setHealth, schedule, addTeamMember,
  applyTemplateContents via `requireMutablePackage`) and `PackageDeliveryService`
  (createEngagement, updateEngagement, createDeliverable, acceptDeliverable,
  assignDeliverableOwner, submitDeliverable, requestDeliverableChanges,
  waiveDeliverable, createTask via a new `requireMutablePackage`).
- **Behavior to cover:** each of these on a CANCELLED or CLOSED package returns a
  409/4xx with "Archived or closed packages cannot be changed." and writes
  nothing. Regression: `setHealth` (and the others) previously used the unguarded
  `requirePackage` and returned 200 while mutating archived history; only
  createTask/decision paths were guarded. Also assert `transition` (restore
  CANCELLED→PLANNED) and `cancel` still work — those deliberately keep the
  unguarded resolver.
- **Why it matters:** archiving must remove all active obligations; a package
  whose tasks/decisions/dependencies are frozen must not still accept health,
  schedule, team, service, or deliverable changes.

### Readiness panel explains stage progression to non-governors

- **Where:** `delivery-package-workspace-dialog.tsx` (readiness "next action"
  fallback).
- **Behavior to cover:** when the package is DRAFT and the viewer lacks
  GOVERN_COORDINATION (Accountable/Responsible/Contributor/Delivery Lead), the
  panel says progressing between stages is the lead planner's decision rather
  than instructing the viewer to move a stage selector they cannot see. Lead
  Planner still sees the actionable "Move this package to Plan details in
  progress" copy.
- **Why it matters:** removes a dead-end that told a package member to perform an
  action only the lead planner can perform.
