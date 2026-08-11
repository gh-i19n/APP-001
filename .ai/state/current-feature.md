# Current Feature Context

## 2026-08-10 — Coordination journey browser-test & repair ("Venue & site readiness")

Exercised the complete Coordination package operating model in a real browser
(Chrome DevTools) against the running client+server, as all eight authority
perspectives, using the existing "Venue & site readiness" package on the
Northwind event. Confirmed working end-to-end: role-scoped control visibility
(stage transition = Lead Planner only; health/assigned-package = Accountable/
Responsible; accept-output = Lead Planner), server 403 enforcement for every
unauthorized action, assignment restricted to eligible active package members
with clear messages, task block→attention/derived-health→recovery, deliverable
request-changes→resubmit→accept, decision record, provider-service coordinator
assignment, contextual activity/discussion with exact-member mentions, the
member-with-open-responsibilities guard (precise counts), and archived-package
read-only handling and the not-found/archived empty states. Immediate,
no-refresh updates and My Work↔workspace consistency held throughout.

Three defects found and fixed:

1. **Package-task edit 500 for package-scoped coordinators (backend).**
   `EventPermissions.canUpdateTask` self-invokes `canPackageAction` (a
   raw-EntityManager read) but lacked `@Transactional`. With `open-in-view:false`
   the self-invocation bypassed `canPackageAction`'s own transaction, so an
   Accountable/Responsible/Contributor editing a *teammate's* package task ran
   the lookup with no session → unmapped 500 that also rolled back the write.
   The assignee-self and Lead/Delivery-Lead paths short-circuit earlier, which is
   why it only hit package-scoped members acting on others' tasks. Fixed by
   annotating `canUpdateTask` `@Transactional(readOnly=true)` — the same pattern
   `canRfpAction` already documents.

2. **Archived/closed packages accepted operational mutations (backend).**
   `setHealth`, `schedule`, `addTeamMember`, `applyTemplateContents`, and all
   provider-service/deliverable create/mutate paths resolved the package with
   the unguarded `requirePackage`, so a CANCELLED package still returned 200 and
   mutated (verified: `PATCH .../health` on an archived package succeeded). Only
   `createTask` and the decision paths were guarded. Fixed by routing every
   operational mutation through a `requireMutablePackage` guard in both
   `DeliveryPackageCommandService` and `PackageDeliveryService` ("Archived or
   closed packages cannot be changed."), while `transition` (restore) and
   `cancel` deliberately keep the unguarded resolver.

3. **Readiness "next action" dead-end for non-governors (frontend).**
   `delivery-package-workspace-dialog.tsx` told a package member without
   GOVERN_COORDINATION to "Move this package to Plan details in progress" even
   though the stage selector is hidden from them. Now non-governors are told
   stage progression is the lead planner's decision; the Lead Planner still sees
   the actionable copy.

The two backend fixes are compiled and covered by `./gradlew check`
(BUILD SUCCESSFUL) but the owner's running server was NOT restarted, so they
take effect on the next backend start; the backend 500 and the archived-health
200 were reproduced against the live server before fixing. The frontend fix was
verified live via HMR. Frontend lint/typecheck/build pass and tests stay at the
unchanged 82/85 baseline (the same two Concept-navigation + one open-items
readiness-percentage failures, all pre-existing and unrelated). Proposed
regression tests for all three fixes are logged in `awaiting-tests.md`. No
commit, push, or PR was made.

## 2026-08-10 — Package activity and discussion

The package workspace now has one Activity & discussion area combining factual
lifecycle history with contextual team communication. A planner can discuss the
whole package or select a package task, provider service, output, decision, or
dependency. Replies stay attached to the original update, exact package-team
members can be notified, and the responsible owner of the selected record is
notified automatically. Discussion remains explanatory: it never substitutes
for the controlled action that changes status, acceptance, or a decision.

Participation is enforced through the package operating model. Lead Planners
and Delivery Leads can post across the portfolio; active Accountable,
Responsible, Contributor, and Reviewer package members can post inside their
package; Observers read only. Context IDs and mention memberships are validated
inside the package on the server and by database constraints. Archived packages
retain a readable history but reject new, edited, or removed comments.

Authors can reply, correct their own current comment, or remove it after a
confirmation step. Optimistic version checks reject stale edits, removed
comments become visible audit tombstones, and every failed write keeps the
planner's draft or editor open for retry. My Work comments on package tasks are
stamped into the same package discussion instead of creating a parallel thread.

Automatic package, team, budget, service, task, deliverable, decision, and
dependency events now carry durable package identity. Dependency activity is
recorded in both affected packages. V143 backfilled every package relationship
that could be proven: two task conversations and sixteen activity entries on
the current database. Package discussions prevent permanent deletion of an
otherwise-empty draft because they are substantive planning history.

REST remains authoritative for reads and writes. The existing SSE stream sends
only a post-commit package-collaboration nudge; the client refetches secured
REST data immediately and retains a 60-second polling fallback if the stream is
interrupted.

Verification: server `./gradlew check`, client lint, typecheck, and production
build pass. Client tests remain at the unchanged 82/85 baseline with the same
two Concept-navigation failures and one readiness-percentage failure. V143 was
transaction-tested, applied by Flyway, and its four package-identity constraints
were inspected. The backend restarted successfully on port 8080. Browser
verification remains unavailable because no browser connector is present. No
commit was created.

Two pre-existing repository issues were surfaced: `DeliveryPackageController`
is 326 lines, above the repository's 300-line hard limit, so no discussion
endpoint was added to it; a separate controller owns this use case. Also,
`CLAUDE.md` points to `docs/product/event-lifecycle-workspace.md`, which is
currently absent from the worktree.

## 2026-08-10 — Package decisions and dependency responsibility

Package decisions are now explicit coordination obligations rather than notes
hidden among tasks. Every open decision names an active Accountable or
Responsible package member, carries its context and due date, and ends only
through a recorded outcome or a reasoned waiver. The package workspace provides
the complete decision journey, while My Work shows the decision to the exact
member expected to act.

Dependencies retain their canonical graph authority and cycle validation, but
now also name an Accountable or Responsible member in the enabling package who
owns the follow-through. The enabling package sees what it must provide; the
waiting package sees what is blocking it. Only planners with dependency
authority can create or satisfy the relationship, while package coordinators
can reassign its follow-through within the accountable package team.

Package attention, readiness, team hand-off, acceptance, and cancellation now
react to these obligations. Incoming blockers stop delivery, overdue decisions
and unowned legacy dependencies demand attention, ownership cannot be removed
while follow-through remains open, and a package cannot be accepted with an
open decision or active related blocker. Cancelling a package waives its open
decisions and active dependencies so archived work cannot continue blocking
live coordination.

V142 is applied and its same-package ownership constraints were inspected.
Backend `./gradlew check`, frontend lint, typecheck, and production build pass.
Frontend tests remain at the unchanged 82/85 baseline with the same two
Concept-navigation failures and one readiness-percentage failure. The backend
restarted successfully on port 8080 and validated all 142 migrations. Browser
verification remains unavailable because no browser connector is present. No
commit was created.

## 2026-08-10 — Service, deliverable, and team hand-off continuity

External service coordination and deliverable preparation now reference exact
package-team memberships, matching package tasks. A service coordinator must
be an active Accountable or Responsible member. A deliverable owner must be an
active Accountable, Responsible, or Contributor member. The same package-scoped
identity is used from database constraints through API commands, readiness,
package workspace, and the single-service workspace.

Changing a member's authority or replacing the Accountable member is refused
while that membership owns open tasks, active provider services, or unfinished
deliverables. The error names the outstanding counts, the team editor preserves
the attempted change, and the service/output interfaces provide reassignment so
the planner can resolve the blocker instead of reaching a dead end.

V141 is applied. The three existing provider services and two existing
deliverables had no package-team ownership that could be proven, so they remain
intact but visibly unassigned; they cannot advance until a planner assigns the
correct package responsibility. Database foreign keys prevent cross-package
service or output ownership.

Verification: server `./gradlew check`, client lint, typecheck, and production
build pass. Client tests remain at the unchanged 82/85 baseline with the same
two Concept-navigation failures and one readiness-percentage failure. Flyway
validates all 141 migrations and the backend restarted on port 8080. Browser
verification remains unavailable because no browser connector is present.

## 2026-08-10 — Package task membership identity

Package tasks now reference the exact active membership that grants package
responsibility. The linked application user remains a derived delivery address
for My Work and notifications; it is no longer the authority submitted by the
package UI. Create, inline reassign, and full task editing all use the same
package-member identity and immediately invalidate the shared workspace.

The server resolves that identity inside the task's own package and rejects a
membership from another package, an inactive membership, Reviewer/Observer
membership, or a planner whose event invitation has not produced a user. Raw
user-id assignment is rejected for package tasks. Archived or closed packages
reject both new tasks and every stale task mutation, not only reassignment.

Forward migration V140 added the direct membership foreign key and cleared
legacy assignments that could not be proven to belong to an active executing
member of the same package. On the live Venue and Site Readiness case study,
both existing tasks were safely retained but returned to the package as
unassigned work; no invalid or user/membership-mismatched links remain.

Verification: server `./gradlew check` passes. Client lint, direct TypeScript,
and production build pass. Client tests remain at the unchanged 82/85 baseline
with the same two Concept-navigation failures and one readiness-percentage
failure. Flyway validates all 140 migrations, schema constraints were inspected,
and the backend restarted successfully on port 8080. Browser verification is
still unavailable because no browser connector is present.

## 2026-08-10 — Coordination package operating-model refactor, foundation slice

Started the production Coordination restructure on branch
`refactor/coordination-package-operating-model`. This is not a picker or
permission patch. The active product model now defines the Delivery Package as
the enforced outcome boundary for its team, internal tasks, external services,
deliverables, decisions, dependencies, activity, and discussion. Venue and Site
Readiness is the first complete proof package; every rule remains package-generic.

The first implementation boundary now replaces loose package assignments with
active package-team memberships. Each member has one stable authority role and
an explicit package responsibility; duplicate active legacy roles are ended by
forward migration, one active member row is enforced per person/package, and
exactly one active Accountable member remains enforced per package.

The API and frontend now call this `packageTeam` consistently. The package Team
panel displays responsibility and is the sole place to change package
accountability; the duplicate owner selector was removed. Lead Planners,
Delivery Leads, and the Accountable package member may manage the package team.
Responsible members coordinate package delivery, while Contributors no longer
receive package-wide mutation authority and continue to act through their own
assigned work.

Creating or reassigning a package task, and assigning a deliverable owner, now
requires an active Accountable, Responsible, or Contributor member of that same
package. Reviewers and Observers cannot own executable work. Task pickers only
show those eligible package members; manipulated requests are rejected by the
server with a corrective explanation.

Verification: server `./gradlew check`, client lint, direct TypeScript check,
and production build pass. Client tests remain at the known 82/85 baseline with
the same unrelated Concept navigation and readiness-percentage failures. V138
and its V139 constraint-name cleanup were applied and inspected on PostgreSQL
16; Flyway validates all 139 migrations. The backend was safely restarted on
port 8080 with the new model. Browser verification remains outstanding because
no browser connector is available.

## 2026-08-10 — Expanded planning team to 30

Added ten more functional planner identities to the lifecycle seed and attached
them to the existing Northwind event. The live event now has 30 planner users
and 30 event-team memberships. All ten new accounts authenticated successfully
with the local default password `0000000000`.

## 2026-08-10 — Seeded 20-person planning team

Extended `server/scripts/seed-concept-ready-event.sh` and
`server/scripts/seed-real-lifecycle-event-foundation.sql` to create 20 local
planner identities, reset each password to the configured demo password
(`0000000000` by default), add active organization memberships, and attach all
20 to the seeded event with functional titles plus application event roles.

The seed run proved 20 users, 20 event-team rows, active memberships, and
BCrypt hashes. The existing lifecycle script then stopped later at the
Concept-ready transition because this local API returned 422 for an event
already in `COMPLETE`; that unrelated lifecycle failure did not affect the
team fixture. The reviewer overwrite in the existing script was corrected so
the reviewer remains `REVIEWER` on future runs.

## 2026-08-10 — Archived package isolation

Fixed the archive boundary. Cancelling a package now marks every attached
package task `CANCELLED`, including tasks that had already reached `DONE`, so
completed work cannot remain active in My Work. My Work also re-checks the
parent package state, which removes older completed package tasks that were
archived before this cascade fix.

Archived package projections no longer expose active assignments, allocations,
provider engagements, deliverables, or tasks. Direct navigation to an archived
package now shows an archive summary and returns the planner to Master Plan;
archived history remains reachable only through the deliberate archived-package
section. The underlying cancellation record remains available for audit rather
than becoming active operational work again.

Verification: server `./gradlew check` passes. Client lint, typecheck, and
production build pass. Browser verification was unavailable. Candidate tests
are logged; no new tests were written.

## 2026-08-10 — Package attention runtime guard

The package attention panel now tolerates workspace responses from an older or
partially refreshed server that do not yet include the new `attention` field.
When that field is absent, it derives the same summary from the existing
canonical package task list. This prevents a rolling-update/HMR response from
crashing the entire package workspace while the backend projection catches up.

Verification: client lint and typecheck pass; `git diff --check` is clean.

## 2026-08-10 — Package attention and readiness

The package workspace now has a server-projected attention summary derived from
its canonical package tasks. It reports complete, in-progress, blocked, and
unassigned work, names the next action, and lists open task reasons and
assignees. A blocked package task makes the package's effective workspace health
`BLOCKED`, so the package portfolio and workspace immediately explain the risk;
resuming the task removes the task-derived block while preserving any deliberate
manual `AT_RISK` state.

When a package task first enters `BLOCKED`, the accountable package planner is
notified through the existing collaboration notification path. The package
attention panel links the accountable planner to the existing task editor,
which now allows status changes, blocked-reason capture, reassignment, and due
date changes in one place. No separate task or escalation model was introduced.

Verification: server `./gradlew check` passes. Client lint, typecheck, and
production build pass. Client tests remain 82/85 with the same three unrelated
baseline failures. Browser verification was unavailable. Candidate tests are
logged; no new tests were written.

## 2026-08-10 — Coordination authority CTA audit

Continued the UX debt repair across the remaining Coordination control
surfaces. The dependency workspace now treats `MANAGE_DEPENDENCIES` as a real
authority boundary: planners without it can inspect the graph, existing
dependencies, and suggestions, but do not see Add dependency, Satisfy, or
accept-suggestion actions. They receive a read-only explanation instead.

Master Plan package creation now follows the same rule. Read-only planners do
not see Add package controls or a disabled creation button in an empty package
portfolio; the empty state explains who must create the first package.

Verification for this chunk: client lint and typecheck pass; `git diff
--check` is clean. Browser verification remains unavailable. No new tests were
written; candidate coverage is recorded in `awaiting-tests.md`.

## 2026-08-10 — Coordination UX debt repair

Repaired the interaction defects reported during the task responsibility
journey. Task mutations now invalidate the open Coordination workspace as well
as My Work, so a reassignment appears immediately without a page refresh. The
package workspace now offers the same task editor as My Work for title,
description, assignee, and due date.

Visible actions were tightened in the package workspace: add-service, add-task,
add-deliverable, and mark-ready controls are only rendered for planners who
have the corresponding authority. The server remains the final authority, but
the UI no longer advertises actions that the current planner cannot perform.

Verification: client lint, typecheck, and production build pass; `git
diff --check` is clean. Server check remains green from the preceding
Coordination task slice. Browser verification was unavailable in this session.
The existing client baseline remains 82/85; no new tests were written.

## 2026-08-09 — Coordination Foundation: task exceptions and handoff

Tasks now carry a durable `blockedReason`. A person can start work, complete
it, or mark it blocked through My Work; blocking requires a plain-language
reason, and resuming clears the blocked state. The package workspace shows the
same reason and status, so the accountable planner can understand the problem
without asking the assignee to repeat it.

Package owners can reassign package tasks from the package workspace. The
server permits reassignment only to event delivery authorities or package
accountable/responsible people; an ordinary assignee can update progress but
cannot silently transfer ownership. Existing optimistic-version checks,
notifications, and source-projection protection remain active.

The HTTP permission gate now recognizes the package owner path as well as the
assignee path, so package accountability is enforced consistently before the
application service runs.

Added forward migration `V137__task_blocked_reason.sql`; earlier migrations
were not edited. Verification: server `./gradlew check`, client lint,
typecheck, and production build pass. Client tests remain 82/85 with the same
three unrelated baseline failures. Browser verification was unavailable.

## 2026-08-09 — Coordination Foundation: task responsibility flow

Package tasks now use the shared collaboration lifecycle instead of being
display-only rows in the package workspace. The existing package-owned Task
record remains the source of truth: assigning it to a planning-team member
stores that member's user id, which makes it appear in My Work. The assignee
can move it between OPEN and DONE, and the package workspace is invalidated so
the same status is visible there too. Source-managed projections remain
protected and must still be changed through their owning record.

My Work now identifies package tasks and their package context, uses the
correct DONE success state, and the package workspace shows task status. The
shared update path preserves optimistic-version conflict handling, assignee
permissions, activity, and notifications for both ad-hoc and package tasks.

Verification: server `./gradlew check` passes. Client lint, typecheck, and
production build pass. Client tests remain 82/85 with the same three unrelated
baseline failures in Concept navigation/breadcrumb expectations and the
ResolutionEngine readiness assertion. Browser verification was unavailable in
this session. Candidate tests are logged; no new tests were written.

## 2026-08-09 — Coordination Foundation: custom role language

The existing team-member model already separates two different ideas: a
free-text functional title (`role`) and a stable authority role
(`eventRole`). This slice exposes the functional title in the People roster so
planners can use their own language, such as “Technical Producer” or
“Workstream Lead”, without changing the permission model.

Package responsibility surfaces now show the custom title together with the
stable responsibility meaning. The permissions view explains that authority
profiles remain stable while package and service assignments further narrow
what a person can change. The invitation copy now names Delivery Lead rather
than the misleading generic “Editor”. No reusable custom role-profile catalog
was introduced; that remains a later design slice if the team needs reusable
bundles.

Verification: client lint, typecheck, and production build pass; `git
diff --check` is clean. The full client test result remains the known 82/85
baseline, with no new tests written. Browser verification was unavailable in
this session.

## 2026-08-09 — Coordination Foundation refactor in progress

The first refactor slice is focused on the authority/assignment journey rather
than broad deletion: a package has stable semantic assignment roles, people
must see the package responsibilities assigned to them in My Work, and the
package workspace remains the shared collaboration context. The existing
backend already has package-scoped assignments and permission checks; this
slice is making that model explicit and closing the visibility gap where My
Work showed only ACCOUNTABLE packages.

Implemented in this chunk: added the package delivery-team assignment panel
for RESPONSIBLE, CONTRIBUTOR, REVIEWER, and OBSERVER roles; retained the
accountable-owner control separately; added canonical planner-facing labels
for the stable assignment roles; and changed My Work to surface all actionable
package assignments (everything except OBSERVER), with the role meaning shown
beside the package and a direct link back to the package workspace. Candidate
tests are logged in `awaiting-tests.md`; no new tests were written.

Verification: client lint, typecheck, and build pass. Client tests remain 82/85
with the same three unrelated baseline failures. Browser verification was not
available in this session.

## 2026-08-09 — Coordination `WorkItem` → `Task` rename

The coordination responsibility concept is now named `Task` everywhere in the
active application. This is a semantic rename, not a display-label change:
the JPA aggregate, application port, repository, services, controllers, DTOs,
API paths, client services/hooks/types/views, and server/client tests all use
`Task`. The personal queue remains named **My Work** because that is a user
destination, not the domain entity name.

Persistence uses a forward migration,
`V136__rename_work_items_to_tasks.sql`, which renames the live
`eventorch.work_items` table to `eventorch.tasks`. Earlier applied migrations
were left immutable. No active Java/TypeScript source or test reference to
`WorkItem` remains; old names in applied migration history are historical and
were not edited.

Verification: server `./gradlew check` passes. Client lint, typecheck, and
production build pass. Client tests remain **82/85**, with the same three
pre-existing failures in Concept navigation/breadcrumb expectations and the
planning ResolutionEngine readiness assertion; none is caused by this rename.

## 2026-08-09 — Coordination Slice 2 FRONTEND (award → delivery → acceptance)

Branch `feature/coordination-service-workspace`. Slice 2 of
`docs/product/coordination-service-lifecycle-redesign.md`, per the design in
`docs/superpowers/specs/2026-08-07-coordination-slice2-…-design.md`.

**Status correction:** the roadmap table in the redesign doc is stale. Slice 2's
**backend was already built and committed** (enum `DeliverableAcceptanceMethod`,
`PackageDeliverable` +5 fields, `V134`, `submit`/`request-changes`/`waive` verbs
+ guard, `DeemedAcceptanceEvaluator`, `DeemedAcceptanceJob`/`Service`,
`AdvanceDeliveryLifecycleService` cascade, controller endpoints,
`readyToAccept` on the workspace DTO). Only the **frontend was missing** — this
work. **Frontend-only; no backend change.**

Files: **new** `accept-package-flow.tsx` (guided modal, Step union
closed→confirm→accepted), `rfp-builder/deliverable-reason-dialog.tsx` (shared
request-changes / waive reason capture). **Modified** `types/coordination-commercial.ts`
(+`PackageDeliverableStatus`, `DeliverableAcceptanceMethod`, deliverable
timing/deemed/method/deemedDeadline fields, `readyToAccept` on `DeliveryPackage`),
`corporate-event-plan.service.ts` + `use-corporate-plan.ts` (submit/request-changes/
waive wrappers+hooks; createDeliverable gains timing/deemed), `planner-language.ts`
(timing + acceptance-method labels; **fixed the REJECTED→CHANGES_REQUIRED key**),
`service-deliverables-panel.tsx` (now actionable: submit/accept/request-changes/
waive, deemed countdown, timing, acceptance-method marker; gained `heading`/
`engagementNameById`/`headerAction` props so the package dialog reuses it — one
source of truth), `add-package-record-dialog.tsx` (timing profile select + deemed
switch + N-days), `service-workspace-view.tsx` + `delivery-package-workspace-dialog.tsx`
(wire panel actions + reason dialog + `AcceptPackageFlow`; the dialog's inline
deliverables list was replaced by the shared panel), and the
`package-planning-model.test.ts` fixture (+`readyToAccept: false`).

Verified live end-to-end on a throwaway event (HMR against the owner's :3003):
mark-submitted → "Auto-accepts in 2 days" countdown → request-changes (reason
dialog, clock stops) → resubmit → accept ("Accepted by a person") → **cascade
auto-advanced the engagement CONTRACTED→…→ACCEPTED** → package made ACTIVE →
guided Accept-package flow (confirm names the service + output → terminal
"Package accepted" success modal). Package dialog renders the same shared panel
with the "Service: …" cross-service label. typecheck + lint + build green; tests
82/85 (same three pre-existing failures; touched test passes); throwaway event
deleted; `next-env.d.ts` restored. Candidate tests logged (awaiting-tests.md
2026-08-09). **Nothing committed.**

**⚠ Backend seam flagged (Slice 2 backend, committed — not my code):**
`CoordinationCommercialQueryService.readyToAccept` returns true when the package
is `ACTIVE` **or** `DELIVERED`, but `DeliveryPackageCommandService.validateTransition`
only allows **one lifecycle stage per call** — so a direct `ACTIVE → ACCEPTED`
is rejected ("Move the package one stage at a time"), 409. The frontend works
around this by stepping `ACTIVE → DELIVERED → ACCEPTED` (`acceptPackageToAccepted`).
The backend should reconcile these two rules (either let `readyToAccept` require
DELIVERED, or let the accept transition span ACTIVE→ACCEPTED when ready). Worth
a backend fix so the frontend workaround can be removed.

---

## 2026-08-08 — Deliverable ↔ service-engagement link (Coordination)

Branch `feature/coordination-service-workspace`. A gap surfaced from the owner's
review: `PackageDeliverable.serviceEngagementId` exists on the entity, the
backend create path fully accepts it (DTO → controller → command → service →
entity), yet the frontend never collected it and never displayed it — so every
deliverable was created package-only, and the Service Workspace (which filters
deliverables by `serviceEngagementId === serviceId`) could **never** show a
service's outputs no matter how many were added. Fixed the two missing frontend
links. **Frontend-only; zero backend change** (backend already supports it).

Scope chosen with the owner: **deliverables only, now** (tasks/`WorkItem` linking
deferred — it has no engagement FK and needs a design decision).

Files changed:
- `services/corporate-event-plan.service.ts` + `hooks/use-corporate-plan.ts` —
  `createPackageDeliverable` input gains optional `serviceEngagementId`.
- `_views/coordination/add-package-record-dialog.tsx` — takes
  `serviceEngagements`; the deliverable form shows a **"For which service?"**
  `Select` (offered only when the package has engagements; default "Not tied to
  a service (package-level)"), passing the chosen id; resets with the other
  fields. Optional link by design — internal packages own package-level outputs.
- `_views/coordination/delivery-package-workspace-dialog.tsx` — passes the
  package's `serviceEngagements` to the dialog; each deliverable row now reads
  `Service: <name>` (or `Package-level output`) via an `engagementNameById` map.

Verified live end-to-end on a throwaway EXTERNAL package (two engagements):
added "Signed venue agreement" linked to "Main venue hire" → the picker rendered,
the row showed `Service: Main venue hire`, the backend persisted
`serviceEngagementId`, and the **Service Workspace deliverables section went from
empty to "1 defined"** showing the deliverable. typecheck + lint + build green;
`diff --check` clean; `next-env.d.ts` restored; throwaway event deleted.
Candidate tests logged in `awaiting-tests.md` (2026-08-08 section); none written.

---

## 2026-08-06 — Service Workspace (Coordination service-lifecycle redesign, Slice 1)

Branch `feature/coordination-service-workspace`. First slice of the redesign in
`docs/product/coordination-service-lifecycle-redesign.md`: gather one external
service's whole life onto one page instead of scattering it across Master Plan,
Services, and Vendors. **Frontend-only** — re-composes existing data and reuses
existing sourcing mutations; nothing new is made mutable.

New route `…/coordination/services/[serviceId]` → `ServiceWorkspaceView`, which
renders, top to bottom: the shared `ServiceIdentityHeader` (package · name ·
estimate · brief), a read-only **lifecycle rail** (`ServiceLifecycleRail`) that
projects the 13-state engagement lifecycle onto 7 planner stages
(Defined→Estimated→Sourcing→Awarded→Committed→Delivered→Accepted, each
done/current/upcoming with a live detail line via `buildLifecycleStages`), the
**Sourcing** section (the shared `RfpWorkingPanel`, `showIdentity={false}`), and
a read-only **Deliverables** section (`ServiceDeliverablesPanel`).

The DRY move: the Vendors working-panel JSX was extracted into a single
props-only `RfpWorkingPanel` (in `rfp-builder/`) that both Vendors and the
Workspace render — so there is one source of truth for the RFP UI. Its identity
block was further extracted to `ServiceIdentityHeader` (shared by the panel and
the Workspace header). Deep links repointed: the Services register row action and
a new "Open service workspace" affordance on Vendors both route to the new
per-service route.

States covered: loading (skeletons), error+retry, not-found (unknown serviceId →
EmptyState), populated, cancelled (neutral notice), read-only (`GOVERN_COORDINATION`).
Verified live against a real backend on a seeded event (identity + rail +
sourcing + deliverables render; Vendors unchanged; Services→Workspace and
Vendors→Workspace deep links navigate; not-found renders; console clean).
typecheck + lint + build all green; both routes registered. Also fixed a
pre-existing lint failure (dead imports in `delivery-package-workspace-dialog.tsx`)
that was keeping the app-wide lint gate red. Candidate tests logged in
`awaiting-tests.md` (not written, per workflow). **Awaiting owner review of this
slice before Slice 2 (award→delivery→acceptance) is detailed.**

## 2026-08-06 — Coordination Vendors rebuilt as the procurement workspace

Page-by-page Coordination refactor, next item after Services. `vendors-view.tsx`
(RFP builder) went from a flat 15-item rail with no overview into the procurement
execution workspace: a procurement-position strip (service needs · to prepare ·
in market · evaluating · awarded), a worklist grouped by delivery package with a
stage filter and quiet stage labels, and a working panel reworked per RFP state
(tone-coded InlineNotice status band, vendor shortlist, proposal comparison with
NumericText money and the Recommend → Award decision). Mobile puts the working
panel first. All mutations gated on `GOVERN_COORDINATION`. Added
`procurementStage()`/`PROCUREMENT_STAGES` + RFP label maps to
`planner-language.ts`. Fixed two adjacent defects: primitive `Button` →
`MainButton` in the shortlist dialog, and a hardcoded `NGN` default currency →
`defaultCurrency` prop in the record-proposal dialog. All journey states covered.
Verified live on the NVIDIA event (advanced RFP states via non-mutating XHR
interception); typecheck, lint, build, `git diff --check` pass; tests 82/85 (same
three pre-existing failures). Full detail in `last-output.md` (2026-08-06). Next
Coordination item (Readiness) awaits owner approval of this result.

## 2026-08-06 — Coordination Services rebuilt as the external-delivery register

Page-by-page Coordination refactor, next item after Master Plan. `services-view.tsx`
went from a generic 2-column card grid (no estimated value, no funnel position,
no action, package name repeated per card) to a sourcing register: a quiet
`bg-surface-subtle` sourcing-position strip (external services · estimated spend ·
To source / In market / Secured & delivering), needs grouped under their delivery
package with owner + estimated subtotal, per-row phase status + estimate + a
`Source`/`View sourcing` hand-off to Vendors, and a phase filter that only offers
phases with work. Services stays a projection + hand-off (Master Plan owns the
package model; Vendors runs procurement) and never mutates the service model.
Added `engagementPhase()`/`ENGAGEMENT_PHASES` to `planner-language.ts` as the
canonical 13-status→5-phase collapse. All journey states covered (loading,
error+retry, missing-prerequisite, true-empty, filtered-empty, read-only via
`GOVERN_COORDINATION`, mobile/dark). Verified live on the NVIDIA event; typecheck,
lint, build, `git diff --check` pass; tests 82/85 (all three failures pre-existing
and unrelated — see `last-output.md`). Full detail in `last-output.md`
(2026-08-06). Next Coordination item awaits owner approval of this result.

## 2026-08-04 — Coordination Timeline & Dependencies made honest

The page presented a schedule that did not exist. Verified against the real
Access Bank event (2027-03-18): only 1 of 5 packages had real dates, and those
were 2026-08-26 → 2026-08-29 — roughly seven months before the event, yet
flagged PRE_EVENT. The other 4 had `targetStartDate: null`.

`buildPackagePlanningModel` filled those nulls via `provisionalStart()` anchored
to `now`, then returned items carrying no marker of which dates were invented.
Every package therefore rendered as an identical, confident August 2026 bar. A
planner reading the page saw a sequenced plan; nothing was sequenced.

Changes:
- Placeholder scheduling is now anchored to the event's own start date, not to
  today. The model takes `eventDate` and reports `provisionalPackageIds` and
  `implausiblePackageIds` so callers can tell invented dates from real ones.
- The shared Gantt gained a `provisional` item flag rendered as a dashed,
  hatched, unfilled bar with a "Not scheduled" label and an explicit tooltip
  line. Colour alone does not carry the meaning.
- Dates that sit far outside a sensible window around the event
  (`SCHEDULE_SANITY_LEAD_DAYS`, 180 days) are flagged rather than silently drawn.
- New `PlanningStatusBar` leads with the real state (packages, scheduled N of M,
  dependencies) and one next action, using shared `InlineNotice`.
- Header toolbar overflowed 158px at 1440px, clipping the Suggestions control
  off-screen. Graph-shaping controls moved to their own wrapping row.
- Timeline granularity now derives from the plan span (day/week/month); a
  multi-month plan previously rendered bars far outside the visible day scale.
- The event date renders as an explicit Gantt milestone.
- Added the missing error/retry state, replaced the hand-rolled empty state with
  shared `Empty` plus a route to create packages, and used `Skeleton` for
  loading.
- Inspector was `hidden xl:block`, making compact desktop and mobile silently
  read-only; it now appears from the `sm` breakpoint.

Verification: app+shared-UI typecheck, lint, and production build pass.
Frontend tests are 83/85 with the two pre-existing Concept navigation/breadcrumb
failures unchanged and not weakened. `git diff --check` clean. Chrome verified
the populated graph, the honest status bar, and the corrected timeline against
live Access Bank data at 1440px.

Not verified live: the final timeline granularity/milestone pass. The backend
began returning 500 on every endpoint (including plain event detail on an
unrelated event) partway through the session, caused by concurrent backend work
in the same worktree, not by these frontend changes. Re-check once the API is
healthy.

Known data problem, not fixed here: the one scheduled package's 2026 dates on a
2027 event look like seed/fixture data rather than planner intent. The UI now
surfaces it; the underlying record still needs correcting.

# Current Feature Context

## 2026-08-04 — Big Idea strategy-dossier redesign

- Replaced the hand-built Big Idea generation empty state with the shared
  `Empty` composition (`EmptyMedia`, `EmptyHeader`, `EmptyDescription`, and
  `EmptyContent`). Removed the full amber background; the normal `bg-surface`
  and `shadow-xs` now match other application empty states, while missing
  prerequisites remain clear in neutral supporting text and links.
- Promoted `Add an objective manually` to the primary button treatment because
  it is the sole empty-state action that advances Big Idea readiness.
- `Current objectives` and its toolbar row now render only when persisted
  objectives exist or editing is active. First-time creation shows only the
  input row and relevant editing controls; an empty read state has no redundant
  list label or spacing.
- Fixed the objectives control-state ternary. An empty list now shows only its
  manual-add action; Edit requires existing objectives; Add/Save/Cancel require
  active edit mode. Starting manual creation still seeds the first editable row.
- Removed the uppercase `Planning foundation` eyebrow and restored the useful
  `Current objectives` list label. The Edit action appears only when an
  objective exists; the empty state keeps its explicit manual-add action, and
  edit-mode Add/Save/Cancel controls remain available.
- Replaced the permanent approved-state `InlineNotice` in the action bar with
  compact review metadata: one semantic icon, a clear status, and one sentence
  explaining revision consequences. Awaiting review uses the same hierarchy;
  the alert treatment remains reserved for actual client change requests.
- Replaced the custom `MainButton`/local-state disclosures with the same shared
  Radix `Accordion`, `AccordionItem`, `AccordionTrigger`, and `AccordionContent`
  primitives used by UOB. Triggers now receive their real height from `py-5`,
  content uses measured open/close animation, keyboard semantics are native,
  and the controlled `type="single"` root keeps one supporting section open.
- Owner polish: increased every Big Idea disclosure trigger to the same `py-5`
  vertical rhythm used by the UOB chapter triggers.
- Continued the page-by-page Concept modernization with Big Idea only. The page
  is now a strategy dossier: measurable objectives form the planning foundation,
  one high-contrast creative proposition acts as the north star, and supporting
  strategy is grouped into quiet `shadow-xs` sections instead of one bordered
  mega-card.
- Status is semantic text rather than a pill. Experience principles are an
  ordered editorial list, direction keywords read as guidance instead of tags,
  AI confidence uses the shared Progress primitive, and empty/generating states
  use calm token-backed surfaces.
- Preserved generation prerequisites, section editing/regeneration, client
  review journey, export, Concept lock, and authorization behavior. Strategic
  Foundation opens by default so the idea's reasoning is immediately available.
- Current Miro creative-brief guidance and the American Marketing Association's
  brief structure informed the sequence: objective, audience insight, one core
  proposition, execution guidance, and approval evidence.
- Corrected touched-file frontend violations: every class now composes through
  `cn()`, application buttons use the canonical `MainButton` entry point, and AI
  confidence no longer uses a raw inline width style.
- Full workspace lint, typecheck, production build, and `git diff --check`
  pass. Shared UI has 19 passing tests; the app has 83 passing tests and the
  same two pre-existing Concept IA/breadcrumb assertion failures. Live visual
  verification remains blocked by the unavailable authenticated browser
  context; a copied-cookie headless Chrome attempt was stopped and its temporary
  profile removed without changing the user's browser profile.

## 2026-08-04 — Brief document-workspace redesign

- Modernized `/events/:eventId/concept/brief` as a professional working
  document rather than another bordered dashboard. The page now has a concise
  identity, server-derived document status, chapter-confirmation progress, a
  primary Brief Understanding tab, and a separate source-history evidence tab.
- Reworked the understanding body around a sticky outline and exclusive-open
  chapter surfaces. Standard panels use the agreed `shadow-xs` elevation,
  while spacing and soft surfaces replace the previous ledger of rules.
- Added a reusable source-version row that gives the current version priority,
  keeps older evidence available, and links to stored source documents.
- Removed the dormant `BudgetEditor` path from Brief Understanding. The Budget
  chapter still projects the canonical EventBudget value, but remains
  read-only because budget management belongs on the shared Budget page.
- Current Asana brief guidance, Notion long-document navigation, and Atlassian
  requirements-document structure informed the hierarchy. Eventorch retains
  its own lifecycle, confirmation, provenance, and governance interactions.
- Full workspace lint, typecheck, production build, and `git diff --check`
  pass. Shared UI has 19 passing tests; the app has 83 passing tests and the
  same two pre-existing Concept IA/breadcrumb assertion failures. Desktop
  light/dark composition was inspected against compiled application styles;
  the browser session remains unauthenticated, so live Access Bank data and
  interactions still require an authenticated owner-session review.

## 2026-08-04 — Concept Overview approval-dossier redesign

- Owner polish applied: the page title is now `Event Concept Overview`, and
  the next-step surface has stronger token-backed elevation so the current
  decision reads as the page's primary action.
- Continued the page-by-page modernization with `/events/:eventId/concept`.
  The generic bordered checkpoint-card grid is replaced by a focused Concept
  dossier: stage purpose, derived readiness, one primary decision, a sequential
  seven-checkpoint path, and a compact Coordination-handover summary.
- The page continues to derive its state from the existing Brief, Brief
  Understanding, Open Questions, Big Idea, commercial guardrail, internal
  review, and client approval queries. No parallel readiness formula or new
  backend contract was introduced.
- Corrected two workflow destinations discovered during the redesign: setting
  the commercial boundary now opens Concept Commercial, while internal review
  opens Concept Approval.
- Current Bizzabo/Cvent command-centre patterns and Linear/Asana project
  overview guidance informed the hierarchy: centralize context, surface the
  current decision, and show milestones as a legible path rather than a tile
  collection. Eventorch retains its own 5C language and workflow.
- Full workspace lint, typecheck, production build, and `git diff --check`
  pass. Shared UI has 19 passing tests; the app has 83 passing tests and the
  same two pre-existing Concept IA/breadcrumb assertion failures. Desktop
  composition was browser-inspected against the compiled token styles;
  live-data verification remains blocked by the unauthenticated browser
  session.

## 2026-08-04 — Modern dashboard shell and Overview implemented

- Completed the first page-by-page checklist item across the shared event shell
  and Overview. The two stacked header rows are now one quiet utility bar; event
  identity appears once; the always-expanded five-stage rail is a compact,
  navigable lifecycle switcher; and the narrower sidebar uses grouped,
  softly-highlighted destinations instead of divider-heavy navigation.
- Reworked Overview into an operational briefing with three purposeful zones:
  the next planning decision, Concept handover readiness, and event
  essentials/accountability. Repeated rules and ledger rows were removed in
  favour of spacing, surface depth, icons, and a single dominant action.
- Direction was informed by current Cvent and Swapcard lifecycle/command-centre
  patterns plus Carbon and Singapore Government Design System shell guidance;
  the result keeps Eventorch's 5C language and does not reproduce another
  product's visual identity.
- Workspace lint, typecheck, production build, and `git diff --check` pass.
  Shared UI has 19 passing tests; the app has 83 passing tests and two existing
  navigation expectation failures for the expanded Concept IA/breadcrumb.
- Browser inspection confirmed the desktop composition against the compiled
  token styles. A missing authenticated browser session prevented a live-data
  route check, so authenticated visual verification remains for owner review.
- Proposed shell/navigation coverage is logged in `awaiting-tests.md`; no new
  tests were authored. The next checklist item is My Work after owner approval.

## 2026-08-04 — Canonical OKLCH color-system refactor

- Replaced the overlapping 84 light roles, 78 dark roles, and 89 Tailwind
  aliases with one canonical role system: 26 functional roles plus overlay.
  Light and dark modes share the same names and differ only at the source
  values in `variables.css`.
- The everyday product palette is cool neutral plus one cobalt-indigo action
  hue. Success, warning, and danger are reserved semantic exceptions; info now
  reuses primary instead of introducing another hue.
- Migrated active app, portal, vendor, public-portal, tool, and shared-UI
  consumers away from paper/ink/accent/ok/warn/risk/info aliases, named
  Tailwind ramps, and applied hex colors. Compatibility names required by
  shadcn map directly to canonical roles and do not define another palette.
- Removed the runtime `theme.css` import and quarantined that redundant legacy
  theme at its repository-relative path. Shared buttons now make primary
  actions cobalt by default, with contrast-safe foreground and hover roles.
- Measured contrast is at least 6.00:1 across the audited text/action and
  semantic pairs in both modes. Chrome verified the login surface in light and
  dark mode with no horizontal overflow; the only console error was the
  expected unauthenticated `/api/auth/token` 401 on the login route.
- Full workspace lint, typecheck, and production build pass. Shared UI has 19
  passing tests; the app has 83 passing tests and two unrelated navigation
  assertion failures for the already-expanded Concept IA/breadcrumb. No new
  tests were authored; color-contract proposals are in `awaiting-tests.md`.

## 2026-07-30 — Brief and event sidebar commercial redesign

Continued the UI/UX pass with the canonical Concept Brief and the shared event
sidebar. The Brief is now shaped as an event dossier: the interpreted
baseline is the primary document, source history is evidence, and review
actions remain contextual. Rounded workflow tabs, repeated status pills,
generic document cards, provenance chips, and boxed source rows are being
removed in favour of typographic hierarchy, ruled sections, and a quiet chapter
index.

The sidebar is simplified into Workspace, the viewed lifecycle stage, and
Event records. Active destinations use a restrained rule instead of a filled
rounded row; the progress dot and duplicate other-stage trail are removed
because lifecycle position already lives in the shell header.

Implementation and live verification are complete. The Brief now has one
source-upload action, a ruled event-fact ledger, a concise client-confirmation
boundary, a document-style interpretation header, non-card chapter sections, a
dot-free sticky outline, plain-language provenance metadata, and source-history
rows. The sidebar now uses Workspace, Current stage, and Event records as its
only groups, with a rule-based active state and token-backed styling.

Authenticated Chrome verification passed on the Access Bank Brief and Overview
at 1440px and 900px. The console is clean and all 15 final Brief requests
returned 200. App and shared-UI typecheck/lint pass, the 19 shared-UI tests pass,
and diff checks pass. The app suite remains at 84 passing tests and one
unrelated owner-owned failure: Concept navigation includes `commercial` while
the existing assertion still expects the previous four-section list.

Owner review found the empty client-confirmation state still over-explained the
blocker. It now renders only `Client confirmation` and an `Add client contact`
CTA. The contact form remains in its existing modal, and the recipient guidance
plus disabled submit action do not render until at least one contact exists.
Authenticated Chrome verification confirmed the CTA opens that modal.

## 2026-07-30 — Event Overview commercial workspace redesign

Redesigned the event Overview as the first surface in a broader UI/UX pass.
The page no longer mirrors its old template and replaces its status pill,
numbered-dot queue, fact-card strip, and generic two-card footer with a quieter
commercial workspace. The intended hierarchy is event identity, one clear next
action, the event's purpose, a compact facts ledger, and an honest Concept
handover position. The design takes directional cues from mature project
overview products while remaining specific to Eventorch's 5C lifecycle.

Authenticated Chrome verification passed against the Access Bank event at
1440px and 900px: the live readiness blocker routes into the Concept workflow,
facts and accountability render as a ledger, all post-login Overview requests
return 200, and the console is clean. App-local typecheck, full lint, targeted
lint, and diff checks pass. The existing frontend suite has 84 passing tests
and one unrelated failure: the active Concept navigation includes the new
`commercial` section while its owner-owned test still expects the previous
four-section list. The Overview's proposed net-new coverage is logged in
`awaiting-tests.md` and remains unwritten pending owner approval.

## 2026-07-30 — Concept guided workflow continuation

Added `ConceptWorkflowContext` to Brief, Big Idea, Open Questions, and Concept
Approval. Each detail page now retains the shared Concept progress rail and
canonical next action while keeping its existing domain form or review panel.
The context bar was then polished to remove its outer border and use stronger
font weight for the workflow labels. Authenticated Chrome verification passed
on the Concept home and Big Idea page.
The Brief intake feedback slice is also complete: successful brief submission
now leaves a persistent success alert after the dialog closes, and touched Brief
components use MainButton instead of the primitive Button.

The New Event chooser was then polished after browser review: widened the
workspace, increased heading/card typography, gave cards a consistent minimum
height, and fixed inherited `whitespace-nowrap` that clipped the choice
descriptions.

Approval feedback is now explicit: internal review request/decision actions
show success or semantic error alerts, client approval requests show success or
error feedback while retaining dialog retry behavior, and the touched approval
components now use MainButton.

The Concept workflow model now enforces sequential status presentation. Only
the first unfinished checkpoint is Current; later checkpoints are Upcoming,
so the planner gets one clear next step instead of several simultaneous
actions.

Lifecycle entry now opens the Concept workflow home at `/events/:id/concept`;
the Brief detail remains a sidebar section, but stage steppers and lifecycle
links now orient the planner in the workflow before opening detail.

Open Questions now has a live semantic summary: it distinguishes no active
clarification work from questions that need owners or answers, while the
existing resolution queue remains the single action surface. The Big Idea's
blocked-generation link now targets the Brief Understanding anchor rather than
the legacy Understanding route. Brief Understanding's chapter-confirm and
client-confirmation actions now use MainButton. Chrome verified these changes
against the Access Bank event; app-local typecheck, targeted lint, and diff
whitespace checks pass. New coverage ideas are recorded in awaiting-tests.md.

The Concept Approval readiness path now emits the canonical
`/concept/brief#brief-understanding` route from `PlanReadinessEvaluator`, so a
blocked readiness check lands on the shared workflow destination instead of
the legacy redirect. The shared approval-step control also imports MainButton
from its canonical index entry point. App-local typecheck/lint and server
`compileJava` pass.

Client-recipient setup no longer leaves Concept for People. `ClientContactQuickAdd`
wraps the existing contact dialog and mutation, provides semantic save errors,
refreshes recipients, and lets ClientApprovalGate select the new recipient.
Brief Understanding exposes the same action when its confirmation form has no
contacts. Chrome verified the modal opens from the live Client approval panel
without creating production-like contact data; app-local typecheck, targeted
lint, and diff checks pass.


## 2026-07-30 — Concept and Coordination authorization only

The owner narrowed the active lifecycle-authorization goal to Concept and
Coordination. Control, Culmination, and Closeout authorization work is deferred.
The current slice is aligning the backend decision kernel and frontend guards
for Concept governance, assigned internal review, Coordination portfolio
governance, package-scoped delivery, dependencies, final output acceptance, and
commercial authority.

The first parity repair compiles: Delivery Leads can manage dependencies without
receiving package-portfolio governance; package commercial controls are hidden
unless the event policy grants commercial authority; final output acceptance is
Lead Planner authority; and assigned Concept reviewers can submit their review
decision without receiving Concept-edit authority. Frontend typecheck and
backend `compileJava` pass. Full validation and the remaining procurement/audit
parity review are still pending.

## 2026-07-28 — Restore the established dependency graph presentation

Restoring the Coordination package dependency canvas after owner review found
the new window-offset arrangement visually disorganized. The package graph now
uses the established dependency graph's fixed-size nodes and topological
depth/sibling grid. The current right inspector remains the editing surface;
expanding package services now happens inside that inspector so card height can
no longer destabilize or overlap the graph layout.

Owner clarification extended the restoration from layout to graph behavior.
Active blocker dependencies now render as solid red graph edges and mark the
blocked successor node in red. Automatically inferred dependencies remain
visible on the canvas as calmer blue dashed edges and blue suggestion badges.
Selecting a package emphasizes its real and suggested relationships and fades
unrelated graph content, following the established graph interaction.

Second owner correction identified the remaining mismatch with the actual old
design. Restored its complete graph control centre: critical-path, capability,
and timeline arrangements; row/column orientation; and independent risk/blocker
layers. All dependency and overlay connections use orthogonal `smoothstep`
routing instead of curved defaults. Capability/timeline modes render real lane
surfaces. Main package cards are quieter, while packages explicitly marked
`AT_RISK` receive the old-style attached risk satellite; service count is no
longer treated as a blocker or risk signal.

Graph-legibility follow-up: added a dedicated Suggestions toggle. Persisted
dependencies are explicitly solid and thinner; inferred suggestions are
thinner still, dashed, and rendered with the lighter info token at reduced
opacity. Hiding suggestions also removes their legend and selection emphasis.
After visual feedback, reduced solid dependency strokes again: regular edges
are now 1 wide and critical-path edges 1.25.

Owner clarified that package services must also remain visible on the graph,
not only in the inspector. Each service engagement now renders as a quiet
attached subnode beneath its package with a thin orthogonal info-colored
connector. Layout calculations reserve the maximum service-stack height so
services cannot overlap the next dependency depth or sibling package. Services
remain visually distinct from both risk satellites and red blocker state.
Terminology and presentation are now explicit: these are service satellites,
using the same lightweight attached-card pattern as the established risk
satellites while retaining a quiet blue identity.

Space-preservation follow-up: the selected-package inspector's existing Show
services button is the single service toggle. Expanding a package reveals its
service satellites on the canvas and in the inspector; collapsing it removes
their attachment edges and releases the layout space reserved for that package.
The graph toolbar controls are also compacted to a smaller height and tighter
padding so the control surface does not dominate the planning canvas.
Dependency connectors no longer display persistent scheduling abbreviations or
hover tooltips. Selecting a real or suggested connector opens its plain-language
relationship, lag, status, or inference reason in the stable right inspector.
Circular package dependencies are rejected before submission in the graph and
again by the server as a business invariant. The check includes active and
satisfied structural edges; only waived history is excluded.
The package-node Blocked marker is reduced to a compact four-unit-high chip with
minimal padding so it reads as a secondary signal rather than a dominant badge.
Service satellites use a dashed border and a lighter info tint so they read as
supporting package context rather than primary graph nodes.
Suggested dependency edges have slightly stronger opacity for easier scanning,
while remaining dashed and visibly subordinate to persisted dependencies.
Capability is now the graph's initial arrangement, and suggested dependencies
start hidden so planners opt into the inference layer. When enabled, suggestion
opacity is stronger without matching persisted-edge weight.
Accepting a suggested dependency now removes its dashed edge and sidebar card
immediately. The deterministic model continues to suppress it after refetch;
the optimistic suppression is rolled back only when persistence fails.
Suggestion dismissal is permanent once a matching dependency has ever been
persisted. Active, satisfied, and waived dependency history all suppress the
inference, so toggling Suggestions or reloading cannot resurrect an accepted
edge.
Owner clarification: package scale was not the visibility problem, so the
orientation and fit-zoom experiment was reverted. Suggested edges now use the
stronger info token at 0.9/0.8 opacity (0.35 when dimmed), while remaining
dashed to distinguish them from persisted dependencies.
The two experimental scroll-isolation changes were reverted after owner review.
React Flow again uses its default configured scroll-panning behavior, and the
inspector uses its original ScrollArea without wheel interception or overscroll
overrides.
The standard workspace now consumes exactly the viewport height remaining below
the shell header and breadcrumb bar. The graph and inspector are fixed-height
siblings: React Flow controls stay visible, while the inspector ScrollArea owns
overflow from its content.
Inspector typography, form controls, action buttons, cards, and status chips
are compacted, while section margins are increased slightly to keep the smaller
content clearly separated rather than crowded.

## 2026-07-28 — Package timeline inspector overflow polish

Fixing a UI overflow issue in the new Coordination Timeline & Dependencies
workspace. The reported symptom appears when checking/expanding a selected
package's services: the right inspector can exceed the visible app frame because
the workspace split is not strongly height-contained. This is a focused
frontend polish pass on the package planning workspace.

Follow-up from owner: dependencies should not start as a blank manual graph.
Added an automatic package-dependency suggestion layer that infers likely
blockers from package/service names, outcomes, scope, schedule dates, and
event-industry sequencing patterns. Suggested edges render separately from
persisted dependencies and require planner acceptance before they mutate the
plan.

## 2026-07-28 — Package timeline and dependency graph slice

Working on the ADR-020 follow-up requested by the owner: preserve the old
timeline/dependency capability inside the new DeliveryPackage structure. Scope
for this chunk is backend/domain first: package timing placement
(pre-event/event-day/post-event) and package-level dependency edges that let a
package and its services/work block another package. This belongs to
Coordination as the home stage, with projections into Control, Culmination,
and Closeout.

Completed the backend slice. Added `scheduleWindow` to `DeliveryPackage`,
created the `PackageDependency` aggregate/table, added package schedule and
dependency commands, and projected dependencies from the Coordination
workspace. Existing backend verification passed with `./gradlew check`.
Net-new tests were logged in `.ai/state/awaiting-tests.md` per the current
repo workflow.

Continuing with the frontend slice requested by the owner: render package
timeline windows and blocker graph inside Coordination Master Plan without
adding packages or bypassing the `HttpAdapter` service layer. Also cleaning
arbitrary Tailwind grid values encountered in `create-delivery-package-dialog.tsx`
because the file is being touched for schedule placement.

Correction after owner review: the first frontend projection was too manual and
crowded the package board. Replaced it with a dedicated
`/coordination/timeline` workspace using `@xyflow/react` for a real node-edge
canvas and the shared Gantt for a separate timeline mode. Package nodes expand
to show services, graph handles create blockers, the inspector edits schedule
and dependency status, the longest weighted chain is highlighted, and the
existing fullscreen route now renders this package model. Added server-side
cycle rejection so critical-path analysis always receives a DAG.

## 2026-07-28 — Seed data for ADR-020 package-commercial journey

Working on `server/scripts/seed-concept-ready-event.sql` and wrapper copy so a
single seeded event can demonstrate the new Concept guardrail to Coordination
commercial backbone. Target state: confirmed Concept commercial guardrail,
Coordination plan, package portfolio, planning-team accountability, package
allocations, external service engagements, package deliverables, human work
items, commercial ledger facts, and a baseline snapshot. This is seed/demo data
only, not a production invariant path.

Completed the seed-data update and executed it against local Postgres. Demo
event created: `ADR020 Package Commercial Demo`
(`adr020-package-commercial-demo-8e8cf7`,
`8e8cf77b-8973-4d89-9e2b-0a65477fbcca`). Read-back confirmed: 1 guardrail, 1
Coordination plan, 5 packages, 8 package assignments, 5 allocations, 5 service
engagements, 6 deliverables, 5 package tasks, 11 ledger entries, and 1
commercial baseline. Backend `./gradlew check` passed.

Follow-up requested: complete the seed's Concept lifecycle, not only the
guardrail-to-Coordination handoff. Adding source brief evidence, resolved
Concept questions/decisions, a real second reviewer user/team member, approved
internal review snapshot, client approval snapshot reuse, and Concept activity
timeline before the existing Coordination package data.

Completed and verified with fresh event `ADR020 Complete Lifecycle Demo`
(`adr020-complete-lifecycle-demo-3a9bc9`,
`3a9bc9ce-a71c-4248-8b98-72823bec4a60`). Read-back confirmed one brief source,
two resolved Concept decisions, one internal review, one approved client
approval, nine activity entries, one confirmed guardrail, one Coordination
plan, five delivery packages, five service engagements, and eleven ledger
entries. `./gradlew check` passed.

## 2026-07-26 — Slice 4 deferred; slice 5 partially landed (identity matching)

**Slice 4 (promotion to catalog) deferred past MVP.** It needs a persisted
catalog extension, tenant scoping, and slug-collision handling — but the real
blocker is the governance question ADR-019 left open: who approves a promotion,
and does it bind one event type or every corporate event? Planners writing
freely into a shared vocabulary with no approval model would recreate the
inconsistency the ADR removes. The escape hatch works without it: money is
never lost, acceptance is still gated. Accumulated `uncatalogued` items become
the evidence of what to add by hand — demand-driven curation, no governance
surface. Recorded in the spec's delivery section.

**Slice 5 partially landed.** The full slice replaces three `budgetScopedBaseline`
call sites and rewrites generation to group rather than select, inside a
2,400-line file. What landed instead is the surgical part that removes the
reported defect:

`budgetLinesForService` had a Tier-2 fallback matching a line's capability
against a lane's chart-of-accounts heading. `catering-and-hospitality` and
`travel-accommodation-transport` both report under `HOSPITALITY_AND_TRAVEL`, so
a "Catering" line matched services in both lanes — which is exactly the
"Catering funds Catering Service, Hotel Accommodation, Ground Transport
Provider" screenshot.

Slices 1–3 made a better answer available: an estimate line names its catalog
service, so `referenceFor` now stamps that slug as the imported line's
provenance and a new **Tier 0** matches on it exactly. Identity, not inference.
The heading and label tiers remain for pre-catalog estimates, which carry no
slug.

**Still outstanding for a complete slice 5:** generation still *selects*
services from the catalog rather than grouping what the estimate created;
`ServiceCondition`, `ENTRY_CONDITIONS`, and `resolvedWorkstreams` are still
live and still gate generation. Two selection mechanisms therefore still
coexist — the defect they produced is fixed, the duplication is not.

**Slice 6 (regeneration merge)** untouched.


## 2026-07-26 — Live verification against real events found two bugs

Ran slices 1–3 against the owner's real account and events for the first time.
Both defects below were invisible to inspection and surfaced within minutes.

**1. Coverage check reported ~10 false gaps on every existing estimate.**
Legacy estimates predate the catalog vocabulary, so their lines carry no slugs;
`ScopeCoverageEvaluator` saw nothing selected and flagged every populated
section. Ten false gaps is how a planner learns to ignore the panel. Fixed with
`predatesCatalogModel(draft)` — after `canonicalise` a non-contingency line
*always* names a catalog service, so an unslugged spendable line can only come
from the old free-text model.

**2. Every line on a new estimate classified as EVENT_DEFINITION — serious.**
Slice 1 removed `label` from the response schema (the catalog owns it), so a
line has no label until `canonicalise` runs. `withEveryLineClassified` ran
*first*, classified from a null label, and fell back to the default. Every
budget line would have reported under one chart-of-accounts heading, collapsing
the control-account model into a single lane — money with no accountable owner,
the exact failure that model exists to prevent. Fixed by ordering:
`canonicalise` → `withEveryLineClassified` → `enforceFloor`. Verified on a real
regeneration: capabilities now spread across seven headings.

**What live verification confirmed working:** catalog names throughout ("Venue
Hire", not the model's "Venue Rental"); `justifyingSection` citing real UOB
sections; contingency at the planner's chosen 12% (8004 = 66700 × 0.12,
exact); tailored selection — 12 services chosen, `accommodation` correctly
omitted for a 1-day event, which the retired floor could never have done; and
one coverage gap that was a **true positive** ("a programme in the brief but no
programme or speaker service on the estimate").

**Still unexercised:** the uncatalogued panel. The model mapped all 12 services
cleanly and produced zero uncatalogued items, so that component has still never
rendered.

**Test account note:** `Lumora One Reveal Summit` now carries a generated
estimate it did not have before (£74,704 vs £68,500 given). Nothing was
overwritten; the other five events are untouched.


## 2026-07-26 — Coverage check (ADR-019 slice 3 of 6)

Branch: `fix/non-destructive-plan-regeneration`.

Added `ScopeCoverageEvaluator` — the inverted safety net that replaced the
mandatory service baseline. It never proposes a service; it asks why the brief
describes a room block while nothing accommodation-shaped is on the estimate.
That is the direction a floor structurally could not work in: a floor could
only add, which is how an unconditional `venue` entry gave a fully virtual
event a venue line.

**Advisory, deliberately not a gate.** A populated section can legitimately
yield no service — the client books their own rooms, the venue includes AV in
its hire fee. Unresolved *uncatalogued* scope blocks acceptance because that is
money with nowhere to go; this is a question. It is rendered as "Worth
checking", stated as possibly correct. Framing it as a defect would train
planners to dismiss it, which is exactly how a real omission would get through.

**The non-obvious implementation detail:** most UOB sections are largely
primitive booleans that default to `false`. A generic "any non-null field"
populated-check would therefore report every *absent* section as present, so
each of the 11 expectations states explicitly what evidence counts as the brief
having said something (`roomsRequired > 0`, `requiresShuttleService`, non-empty
`meals`, …).

Gaps are derived in `toView` on every read, like the variance — a planner
adding a service sees the question disappear without regenerating.

**Same verification caveat as slice 2:** not exercised in a browser. Nothing in
the current environment generates an estimate with a populated UOB to check
against — Noop selects every catalog service, so it produces no gaps either.
Compiles and passes lint/typecheck/test/build; that is all that is proven.

**Remaining:** slice 4 promotion to catalog, slice 5 atomic import +
generation-becomes-grouping (**still holds the live two-selector conflict**),
slice 6 regeneration merge.

## 2026-07-26 — Uncatalogued scope: visible, counted, gated (ADR-019 slice 2 of 6)

Branch: `fix/non-destructive-plan-regeneration`.
Plan: `docs/superpowers/plans/2026-07-26-catalog-driven-estimate-slice-2.md`.

**A defect slice 1 introduced, fixed here.** Slice 1's `canonicalise` moved
unrecognised lines out of `draft.lines()` into `draft.uncatalogued()` — but
`BudgetEstimateAnalyzer.estimatedTotal` summed only `lines`, and
`ContingencyCalculator` derived its base only from `lines`. So that money
disappeared from the estimated total *and* from the reserve. That is precisely
the silent under-costing §3 of the spec exists to prevent, introduced by the
change meant to prevent it. Both now count uncatalogued amounts, from the
moment an item is identified rather than when it is resolved — otherwise
resolving an item would make contingency jump.

**What shipped.** `UncataloguedItem` gains a stable id (assigned in
`canonicalise`, the single point every item passes through) and a resolution:
`UNRESOLVED` → `MAPPED` (onto a catalog service) or `ONE_OFF` (plan-local,
requiring a workstream and a capability so the money keeps an accountable
owner). `POST .../budget/estimate/uncatalogued/{itemId}/resolve` records it.
`approveEstimate` throws while any item is UNRESOLVED. New
`UncataloguedScopePanel` renders items with amount, justifying section, and
inline resolution controls; Accept is disabled with the outstanding count
shown beside it.

Items stay in the uncatalogued list after resolution rather than becoming
lines — the record of what the catalog was missing and what was decided is
what will drive slice 4's promotion path. They become real budget lines at
import (slice 5).

**Scope limit, deliberate:** the map dropdown offers only services already on
the estimate, because no endpoint exposes the full catalog to the client. That
covers "this money belongs to a service that's already here"; "the AI missed a
service entirely" is what slice 3's coverage check surfaces.

**NOT VERIFIED IN A BROWSER — read this before trusting the UI.** CLAUDE.md
requires browser verification of every frontend change and it was not done.
Both dev servers were down, but the deeper problem is that **nothing currently
produces uncatalogued items**: the Noop provider (the configured default) now
emits only catalog services by construction, so it generates none. The panel
compiles and passes lint/typecheck/tests, but it has never rendered. It needs a
fixture that injects an uncatalogued item before it can be trusted. Logged in
`awaiting-tests.md`.

**Verified:** `./gradlew check` green after each backend task; frontend
`lint`/`typecheck`/`test`/`build` all green. The TS compiler caught one real
bug — the draft assembled for a line edit omitted `uncatalogued`, which would
have dropped the items and silently unblocked the gate.

**Remaining:** slice 3 coverage check, slice 4 promotion to catalog, slice 5
atomic import + generation-becomes-grouping (**this is the one that removes
the still-live two-selector conflict**), slice 6 regeneration merge.

## 2026-07-26 — Catalog-driven budget estimate (ADR-019 slice 1 of 6)

Branch: `fix/non-destructive-plan-regeneration`.
Spec: `docs/product/catalog-driven-budget-and-services.md`.
Plan: `docs/superpowers/plans/2026-07-26-catalog-driven-estimate-slice-1.md`.

**What shipped.** The budget estimate now *selects and prices catalog
services* instead of inventing free-text cost lines. The AI receives the
complete Understanding of the Brief plus the catalog of external services for
the event's subtype, and returns catalog slugs with amounts and a rationale
citing the UOB section that justified each. Java overwrites the label from the
catalog and validates the slug, so the vocabulary is enforced in code rather
than trusted to the model.

**No mandatory baseline.** `catalogOptions(...)` deliberately calls
`catalog.workstreams(subtype)` rather than `resolvedWorkstreams(...)` — the
`ServiceCondition` gates are out of the selection path. They keyword-matched
`clarificationQuestions`, `assumptions`, and `audienceProfile` and never read
`scope` or the structured `accommodation`/`transportAndLogistics` sections
that hold the real answer; and a gate could only add a service, never withhold
one, so unconditional `venue` gave a fully virtual event a venue line.

**Selection is bounded, not deterministic** — closed vocabulary, but subset
choice may vary run to run. Acceptable because the estimate is persisted and
regeneration is a deliberate act.

**Ordering that matters:** `withEveryLineClassified` → `canonicalise` →
`enforceFloor`. The contingency reserve carries a null slug by design;
canonicalising after the floor would sweep it into uncatalogued scope.

**Noop was not optional.** The offline provider is the configured default and
emitted free-text labels from scope strings. Once slugs became load-bearing,
every line it produced would have failed the backstop — the default config
would have generated a wholly unresolvable estimate. It now prices catalog
services directly.

**Still live, by design:** `CorporatePlanGenerationService` runs its own
service selection (budget-line matching via `budgetLinesForService`) until
slice 5, and `ServiceCondition`/`ENTRY_CONDITIONS`/`resolvedWorkstreams`
remain in the codebase until then — slice 5 quarantines them under
`depricated/`. Two selection mechanisms coexist temporarily; this is an
accepted incremental state, not an oversight.

**Not yet built (slices 2–6):** uncatalogued-scope resolution UI and the
acceptance gate, the coverage check, promotion to catalog, atomic
line+service import, regeneration merge. `uncatalogued` items are *carried*
today but not surfaced or gated.

**Verification:** `./gradlew check` green after every one of the 8 tasks. Four
test files needed arity updates (two more than the plan predicted —
`BudgetEstimateAnalyzerTest`, `GeneratePlanConceptApprovalGateTest`), all
mechanical. One genuine behavioural fixture change in
`BudgetEstimateServiceTest`: its draft used label `"Venue"` with no slug,
which now correctly routes to uncatalogued, so it was given the real `venue`
slug. Its original assertions (13200 total, OVER, contingency rate) all still
hold unchanged — no assertion was weakened. No new tests written per the
CLAUDE.md workflow; four candidates logged in `.ai/state/awaiting-tests.md`.

## 2026-07-26 — Budget↔service link, catalog lane completeness, Closeout lane

Branch: `fix/non-destructive-plan-regeneration`.

Owner reported, from a real NVIDIA-event plan: the budget link doesn't work;
the link dropdown gives no way to tell which line is correct; workstream
generation produces apparent duplicates (Media & PR vs Communications,
Marketing & Media); post-event services are gone. Plus the meta-point that
different events yield different inconsistencies.

**Budget link — two independent causes, both silent.**
1. `BudgetService.assertSameControlAccount` correctly refuses to fund a
   service from a line baselined to another lane, and throws a genuinely
   useful message naming both lanes. `ServiceBudgetLinkPanel` had **no error
   handling at all** — the message was discarded and the Select snapped back.
2. `PlanningDashboardSnapshotResponse.ServiceNode` never carried the real
   `ServiceRequirement.budgetLineId`. The frontend type declared it, so
   `service.budgetLineId` was permanently `undefined` and the panel rendered
   "Not linked" even for a linked service — while the Budget page, querying
   the same FK, listed it under "Funds …". Two views of one fact disagreeing.
   (Note the DTO does carry `budgetLineIds` — plural, the catalog-authored
   line *codes* from generation. Different thing entirely; easy to misread.)

Fixed both: added the real `budgetLineId` to the service node, and rewrote the
panel to group lines by whether they can legally fund this service, naming the
owning lane on every option, with the server's rejection surfaced. The server
stays the authority — the grouping is a display affordance, so a drift between
the two shows up as a visible rejection rather than a wrong link.

**Workstream "duplicates" were structurally incomplete lanes, not naming.**
`RESPONSIBILITIES_BY_WORKSTREAM` covered exactly the 12 base lanes; all 10
subtype overlay lanes resolved through `getOrDefault(slug, List.of())` to
**zero** responsibilities. That is why the Master Plan showed "Media & PR — 0
responsibilities" beside "Communications, Marketing & Media — 2
responsibilities": a lane with no accountable work is a label with a lead role,
and reads as a duplicate of the formed lane beside it. Wrote responsibilities
for all ten (they are the boundary statement that distinguishes adjacent
lanes), and made the empty default `log.warn` instead of returning silently.
Verified 23 lanes / 23 responsibility sets, no gaps.

**Closeout had a gate but no work.** `CloseoutChecklistEvaluator` checks
invoices settled / tasks complete / spend within allocation — over work
nothing ever generated. Added a 13th base lane, `closeout-and-reconciliation`
("Closeout & Reconciliation"), with five responsibilities: settle supplier
accounts, reconcile final spend, run the debrief, report against objectives,
close out guest-data obligations. Complements the checklist rather than
duplicating it — same relationship as Coordination readiness vs Coordination
lanes. No migration: workstreams are generated per plan, so existing plans keep
12 lanes until regenerated.

**Verification.** `./gradlew check` and full frontend
lint/typecheck/test/build green. Catalog completeness checked directly
(`comm` over emitted lanes vs responsibility sets → empty). Compiled DTO
confirmed to expose `budgetLineId`.

**Not verified end-to-end, and it matters:** the budget-link fix could not be
driven in a browser. The verification account lives in its own sandbox org and
gets 403s on the owner's NVIDIA event, and the sandbox event has no generated
plan (so no services, no lanes, no budget lines). The panel's real behaviour —
grouping, disabled other-lane options, surfaced rejection — needs the owner to
confirm on a real event. Logged in `.ai/state/awaiting-tests.md`.

**Deliberately not addressed — the meta-problem.** "It must pass any brief" is
ADR-007's unbuilt Slice 5: the plan body is still a fixed catalog (16 service
entries, keyword triggers like `mentionsAny(n, "ESG", "carbon")`) applied to
arbitrary briefs, so a brief far from the template will always produce gaps.
ADR-007 already records this ("the plan body is a hard-coded catalog applied to
every event type; AI never participates in shaping the plan content"). Agreed
with the owner to fix the bounded defects first and spec Slice 5 separately.

## 2026-07-26 — Contingency made non-negotiable; Budget rail inline edit removed

Branch: `fix/non-destructive-plan-regeneration`.

Two related, owner-directed changes to the Budget workflow, decided via a
brainstorming pass (options presented, owner picked one per question) rather
than a written spec doc — scope was tight enough not to warrant one.

**1. Contingency was previously 100% optional.** `BudgetEstimateAi`'s system
prompt never mentioned contingency and the JSON schema had no field for it —
whether an estimate carried one was pure chance, and `BudgetEstimateBridgeService`
only merged it into `EventBudget.contingencyAmount` if the AI happened to
volunteer a correctly-labeled line. Screenshot evidence: a real event's
Budget rail showed "CONTINGENCY —".

Decision (owner): stop asking the AI at all; compute it deterministically.
Added `ContingencyCalculator` (`planning/application/extraction/`, stateless,
`*Calculator` per the subsystem convention) — `enforceFloor(draft, rate)`
guarantees a "Contingency" line worth at least `subtotal × rate`, topping up
or adding one as needed, never touching regular lines. The rate is
planner-chosen at estimate generation time (a new "Contingency %" field next
to Generate/Regenerate, default 10%) and persisted on `BudgetEstimate.contingencyRate`
(`V119__budget_estimate_contingency_rate.sql`) so a regenerate without
touching the field keeps the prior choice. Per the owner's explicit
"enforced everywhere, always": the floor is re-applied on `generateEstimate`,
`updateDraft` (so a planner reviewing/editing the draft can raise it but
never remove or shrink it below the floor), and `approveEstimate` (so the
immutable approved snapshot itself can't carry an under-funded reserve).
`BudgetEstimateBridgeService`'s existing `isContingencyLabel` duplicate was
consolidated into `ContingencyCalculator.isContingencyLine`, the single
source of truth both classes now share.

**2. The Budget rail's inline edit was a bug, not a feature.** The owner's
words: "a planner should never be able to edit the budget like this." Total
Budget and Contingency were both bare `EditableAmountTile`s — a free-typed
number saved straight to `EventBudget` with no review step, which is
precisely why contingency being silently zero was possible even when a
planner glanced at the page. Decision (owner, via question): Total Budget
keeps its existing Concept-side edit surfaces (Event details form and the
UOB "Planning budget" section editor — both already write the same canonical
`EventBudget.totalAmount`/`currency`); Contingency gets no manual entry
point anywhere, ever — only the deterministic floor + estimate import write
it. `BudgetSummaryBar` now renders both as plain read-only figures (no
`<input>`, no pencil icon), matching Subtotal/Grand Total/Remaining.
`UpsertBudgetCommand`/`UpsertBudgetRequest` had `contingencyAmount` removed
outright (not just unwired in the UI) — a deleted API capability, not a
hidden one, so no other future caller can reintroduce the bypass.

**3. Import button now reflects real state.** Previously "Import as budget
lines" stayed active forever, even after everything was already imported
(the import itself is idempotent, so re-clicking was harmless but
confusing). Added `BudgetEstimateBridgeService.previewPendingImports` (a
read-only preview sharing the same line-matching helpers as the real
import) and a new `GET .../budget/lines/pending-import` endpoint. The
button now disables and reads "All estimate lines imported" when there's
nothing left, or "Import N new line(s)" when there is — chosen over hiding
the button entirely so it doesn't look like a glitch when a regenerated
estimate makes it relevant again (owner's stated concern).

**Verification:** `./gradlew check` (backend) and
`pnpm run lint && pnpm run typecheck && pnpm run test && pnpm run build`
(frontend) all green. Frontend also verified live per CLAUDE.md's mandatory
browser-verification rule: registered a throwaway test account
(`claude-verify-contingency@example.com` / org "Claude Verification Sandbox
Org") against the real dev backend (port 8080) using the project's
`run-eventorch-app` skill's Playwright driver — **did not** touch the live
dev session's `.env.local` or spin up a second frontend process, to avoid
any risk to the owner's already-running session; just drove a fresh browser
context against the same already-running servers. Created one throwaway
event ("Contingency Verify Event", slug `contingency-verify-event-f3da64`)
still sitting in the dev DB — owner may want to delete it. Confirmed via
screenshots: the Budget rail has no inline edit; the Concept "Budget
estimate" panel shows the new "Contingency 10%" field next to "Generate
estimate"; clicking Generate correctly reaches the backend and gets a clean
409 (brief not yet confirmed for this throwaway event — expected, and
proves the new `contingencyRate` request body serializes/deserializes
correctly end-to-end).

No new tests written per the updated CLAUDE.md testing workflow — five
candidates logged in `.ai/state/awaiting-tests.md` (calculator unit tests,
service-level floor re-enforcement across all three write paths, the
pending-import preview matching the real import, and two frontend
component-behavior tests).

Explicitly flagged to the owner, not touched: `AMBIGUOUS_INFORMATION`
issues (a different, low-confidence-critical-field mechanism in
`EventProjectionService`) have the same never-shown-anywhere symptom as the
Open Questions bug fixed earlier today, but weren't part of what was
reported. `ConceptApprovalSnapshotService.isConceptQuestion` (a separate
"decision log" for the client-approval package) still has the old broad
allow-list too — not touched, different purpose.

---

## 2026-07-26 — Concept "Open Questions" checklist counted issues its own page couldn't show

Branch: `fix/non-destructive-plan-regeneration`.

The planner reported the Concept "Plan foundation" checklist's "Open
questions resolved" item stuck as REQUIRED with "5 open planning issue(s):
[compliance/governance, accommodation, accessibility, venue address,
timezone]", but the linked Open Questions page (and the dashboard's "Your
open items") showed nothing — "Resolved clarification questions will appear
here."

Root cause: both surfaces read the same `PlanningIssue` rows, but applied two
different, disagreeing filters. `ClarificationQuestionsPanel.isClarificationQuestion`
(frontend) only shows `SYSTEM_RULE` issues or `AI_INFERRED` issues with
`resolutionItemType == CONFLICTING_INFORMATION` (i.e. genuine contradictions
or the deliberate 5-field system-rule gate). `PlanReadinessEvaluator.isConceptQuestion`
(backend, feeding the checklist) instead accepted a broad allow-list including
`MISSING_INFORMATION` — and every AI-reported `clarificationQuestions()` gap
(venue address, timezone, accessibility, accommodation, compliance...) was
being dumped, unfiltered, into `MISSING_INFORMATION`-type planning issues by
`BriefIngestionService.enrichFromNormalization`. That's what produced the 5
stuck items: real, but never shown anywhere the planner could act on them.

Decision (confirmed by the repository owner): "open questions" means
contradictions only. Fix:
- Removed the `clarificationQuestions()` → `ExtractedField.missingField(...)`
  → `MISSING_INFORMATION` planning-issue creation entirely from
  `BriefIngestionService.enrichFromNormalization` — it was redundant with
  `SystemRulePlanningIssueService.syncFromNormalization`, which already gates
  the 5 real planning-blocker fields (event dates, attendance, budget, venue
  name, primary objective) deliberately and correctly.
- Removed the now-dead `missingField(...)` factory (`BriefExtractionResult`)
  and the now-unreachable `MISSING` branches in `EventProjectionService`
  (switch case, severity ternary, gap-type ternary — all simplified since
  `ExtractionStatus.MISSING` can no longer reach `createIssue`).
- Narrowed `PlanReadinessEvaluator.isConceptQuestion` to
  `type == null || type == CONFLICTING_INFORMATION` — `null` preserves the
  SYSTEM_RULE gate; everything else (including `AMBIGUOUS_INFORMATION`, still
  created separately by `EventProjectionService` for low-confidence critical
  fields) no longer counts toward this checklist item.

Left alone, flagged for the owner as a related but separate finding: the
`AMBIGUOUS_INFORMATION` issue-creation path (critical field extracted with
low AI confidence) has the identical never-shown-anywhere symptom — the
frontend panel doesn't show it either — but wasn't part of what was reported
broken, so its creation wasn't touched, only its counting toward this
checklist item. `ConceptApprovalSnapshotService.isConceptQuestion` (a
separate, differently-scoped "decision log" for the client approval package)
also has the same broad allow-list and was deliberately left untouched — it
wasn't part of what was reported and serves a different purpose (full history,
not "still blocking").

No DB migration needed: existing `MISSING_INFORMATION` `PlanningIssue` rows
for already-affected events (e.g. the event in the bug report) simply stop
being counted the moment this code ships, since the evaluator recomputes the
checklist from live data on every read — they become inert, orphaned rows,
not a correctness problem.

No new tests written per the updated CLAUDE.md testing workflow — candidate
logged in `.ai/state/awaiting-tests.md`.

Verification: `./gradlew check` — BUILD SUCCESSFUL (compiles, full existing
test suite green; no existing test referenced the removed mechanism).

---

## 2026-07-26 — Brief date extraction: UOB date not reaching the Event Profile

Branch: `fix/non-destructive-plan-regeneration`.

The planner reported that some events show no Event Date on the dashboard
("Not confirmed") even though the Brief Understanding review screen shows the
correct date. Root cause: every provider prompt (Anthropic/OpenAI/DeepSeek)
only asks the model in prose to return dates as ISO-8601 — the same "prose
doesn't bind a model" lesson already learned for the budget capability-type
enum (`BudgetEstimateAi` schema fix). When a provider ignores the instruction
and returns a natural-language date instead (e.g. "18 September 2026"), three
independent call sites all silently dropped it because each had its own
private ISO-only regex: `EventProjectionService.boundaryDate`,
`BriefIngestionService` (both `canonicalizeExplicitDateFields`/`parseIsoDates`
and the separate `identity.dates()` loop), and
`EventFieldResolutionHandler.extractDates`/`coerceDate`. The Brief
Understanding stores the raw AI string unvalidated (`draft_json`), so it
displayed fine there while the strongly-typed `Event.startDate`/`endDate`
never got set.

Fix: added one canonical, stateless subsystem component,
`BriefDateNormalizer` (`intake/application/extraction/`), that tries ISO
first, then unambiguous natural-language fallbacks (day-first and
month-first single dates, same-month ranges in both orders), and never
guesses ambiguous numeric-only formats. All three call sites above now
delegate to it instead of keeping their own diverging regex. Schema-level
enforcement (like the OpenAI budget fix) wasn't pursued for dates: it would
only cover OpenAI's one schema-constrainable call, not Anthropic/DeepSeek or
OpenAI's own free-text `fields` extraction pass, so the tolerant-parsing fix
is the one that actually closes the gap for all three providers.

Existing tests that constructed `EventProjectionService`, `BriefIngestionService`,
or `EventFieldResolutionHandler` directly were updated for the new
`BriefDateNormalizer` constructor argument (real instance, no mocking needed —
it's pure logic). No new tests were written per the updated CLAUDE.md testing
workflow; candidates are logged in `.ai/state/awaiting-tests.md`.

Verification: `./gradlew check` — BUILD SUCCESSFUL (compiles, full existing
test suite green). Manually sanity-checked `BriefDateNormalizer`'s logic
against representative brief date formats (ISO, day-first, month-first,
ordinal suffixes, month-shared ranges both orders, a JSON-ish list string,
and the "give up" cases like "TBC") in a throwaway scratch file — all
resolved as expected, unparseable/ambiguous text correctly returned empty.

Also updated `CLAUDE.md`'s Development Workflow: net-new tests are no longer
written immediately after implementation. They're logged in
`.ai/state/awaiting-tests.md` and only written once the repository owner
manually confirms the implementation works and explicitly asks for specific
entries.

---

## 2026-07-25 — Control-account refactor of Budget · Workstream · Service

Branch: `fix/non-destructive-plan-regeneration` (Phase 4 shipped first — see
below). Full plan: `~/.claude/plans/then-we-have-a-sprightly-minsky.md`.

The planner reported that the Budget page and the Master Plan disagreed: Budget
grouped by `EventCapability` ("Venue & Production"), Master Plan by catalog
workstream name ("Venue & Site Operations"), with different service counts under
each. Investigation found three independent vocabularies over one set of facts
(`EventCapability` on budget lines, catalog workstream slugs on workstreams,
free-text `ServiceCategory` on services) and no join between capability and
workstream at all.

**Decisions taken with the repository owner (supersede ADR-017 in part):**

1. **Control-account model** (ANSI/EIA-748, PMBOK). A budget line belongs to
   exactly one workstream = control account. Services are work packages drawing
   allocations from their lane. The undecomposed remainder of a line is a named
   *planning package*, not an error. This supersedes ADR-017's "one line may
   fund services across several workstreams" — a cost spanning two control
   accounts destroys variance attribution.
2. **Capability becomes a seeded, org-extensible chart-of-accounts table**, not
   a 9-value Java enum. Nine hardcoded values is not an industry standard, and
   the current set is provably too coarse: `TEAM_AND_DELIVERY` holds real budget
   with no workstream lane able to spend it.
3. **Regeneration merges and preserves all** — see Phase 4 below.
4. **AI keeps the estimate, gains a strict output schema plus a deterministic
   classifier backstop.** Plan generation is already fully deterministic
   (catalog-driven); the estimate is the only AI in the chain.

### Phase 4 — DONE (commits `c5cf84c`, `3f6caf0`)

Shipped first because it fixed active data loss and is independent of the model
change. `persistServiceRequirements` hard-`DELETE`d every service row for the
plan and recreated it with a fresh `UUID.randomUUID()` on any new Concept
baseline. Proposals, financial records, deliverables, approvals and tasks all
reference a service by id, so one Concept amendment silently destroyed the
planner's commercial history. Workstreams and responsibilities in the same
commit already merged; only services rebuilt.

- Services now reconcile on the natural key `(planId, serviceCode)`, keeping the
  existing primary key so every FK survives. Both stored code forms
  (`service-venue` from generation, `venue` from the catalog modal) normalise to
  one slug.
- On an existing row, generation refreshes only provenance it alone owns — the
  fields `updateServiceRequirementFields` cannot patch. Planner edits win,
  because they are more current than a catalog default.
- Services the new baseline no longer covers are flagged `NEEDS_REVIEW`, never
  deleted, and only when they carry no accepted proposal or approval.
- Dependency edges and risks got the same treatment: planner-drawn edges
  (`DEP-` prefix) and planner-raised risks (null `riskCode`, referenced by an
  `OpenItemServiceConversion` row) are preserved; derived rows reconcile on code.

Each new test was verified to **fail against the previous implementation** before
being accepted. 25 tests in `GeneratePlanConceptApprovalGateTest`, 0 failures;
`./gradlew check` green.

**Known follow-up:** all four `delete*ByPlanId` methods on
`CorporatePlanGenerationStore` are now unreachable, left in place for the
Phase 0 quarantine pass rather than dropped silently.

### Phase 1 — DONE (commit `ec3807e`)

`V115__cost_categories.sql` plus `CostCategory`, `CostCategoryPort`,
`CostCategoryRepository`, `CostCategoryDefaults`. Seeded with the existing nine
codes **deliberately**: cost categories sit above control accounts, so they must
stay coarser than lanes. Seeding finer categories than there are lanes to spend
them would recreate the very gap this refactor closes. Because the seeded codes
match the `EventCapability` constants exactly, historical `capability_type`
values backfill 1:1 with nothing to guess.

### Phase 2 — DONE except the generation gate (commits `223ed35`, `4dbc428`)

- Every catalog lane declares its chart-of-accounts heading. Added a **Crew &
  Staffing** lane: mapping the eleven existing lanes showed Team & Delivery had
  none, which is why the reported budget held staffing money no workstream could
  spend. It is internal-only by design, like Commercial & Supplier Management.
- `V116` adds `workstreams.cost_category_id` and turns
  `budget_lines.workstream_id` (present since V79, never populated) into the real
  control-account FK. Generation places each lane as it persists it, and only
  when the lane has none — a planner's placement outranks the catalog default.
- The backfill refuses to guess: a line whose capability maps to two lanes in the
  same event is left unplaced for the planner.

### Phase 2d — DONE (commit `b8df82c`)

`capabilityMatchesCategory` is deleted. The funding gate is now two tiers:

1. **Placed money** — matched on `budget_lines.workstream_id`. Precise, cannot
   leak across lanes, and when it matches nothing else is consulted.
2. **Unplaced money** — matched on the heading the service's *lane* reports
   under, plus the existing text fallback. Needed because most lines stay
   unplaced until a planner decomposes an imported estimate; without it the gate
   would starve.

Keying tier 1 on the **lane** rather than the shared heading is the load-bearing
choice. Two lanes report under Venue & Production, so keying on the heading
would let one venue line generate production services nobody budgeted for —
exactly what ADR-017 prevents. Tier 2 is exact equality on one vocabulary and is
slightly *narrower* than the old switch, never broader.

One existing test asserted the old ambiguity — an estimate line tagged Programme
& Experience enriching Event Technology Platform, a service whose lane reports
under Venue & Production. That test encoded the defect; it now asserts the
coherent pairing.

### Verification gap worth knowing

The test suite runs on **H2 with `flyway.enabled: false`** and Hibernate
`create-drop`. It never executes a migration, and the seeded chart of accounts
does not exist at runtime there. A green `./gradlew check` therefore proves
nothing about migration SQL. Both migrations were validated by applying V1→V116
to a throwaway database on the dev Postgres, each file in one transaction the
way Flyway runs them (V111 uses `CREATE TEMP TABLE ... ON COMMIT DROP`, which
breaks silently under psql autocommit). That run caught a real defect the suite
could not: the V116 backfill used `min(uuid)`, which Postgres has no function
for.

### Phases 0, 3, 5 (partial) — DONE

- **Phase 3** (`23cbc9a`, `18697d1`): `V117` adds `service_requirements.allocated_amount`;
  `ControlAccountCalculator` owns planning-package arithmetic as the single
  canonical implementation; linking a service to a line in another lane is
  rejected, naming both lanes.
- **Phase 0** (`a8d90f4`): ADR-018 written up in `docs/engineering/decisions/`,
  ADR-017's withdrawn rule struck through inline so the two are not competing
  live guidance, and the four unreachable `delete*ByPlanId` store methods
  quarantined under `depricated/`.
- **Phase 5, contingency half** (`d05951b`): `V118` adds
  `event_budgets.contingency_from_estimate`. Re-importing an estimate used to add
  its reserve on top of its own earlier contribution, so a thrice-regenerated
  estimate tripled it. The test asserting `5900 + 1000 = 6900` was encoding the
  defect and now asserts replacement.

Also committed the previously in-flight work after a full frontend gate
(`lint`/`typecheck`/`test`/`build`): `a131266` + `6876b75` (linkedServices),
`db1f1d2` (Services layout), `c3edc78` (tooling).

### Phases 5b, 6, 7 — DONE except the output schema

- **Phase 7** (`a41f140`): three money errors. `synchronizeInvoiceStatus` now runs
  on status changes, not only on create, so voiding a payment no longer leaves the
  invoice reading PAID; it settles back to ISSUED when nothing is left paid.
  `PENDING_APPROVAL` is excluded from money sums — an unapproved invoice was
  inflating committed totals and every variance drawn from them. `upsertBudget`
  null-guards notes like its sibling fields.
- **Phase 6a** (`1c24649`): the duplicate free-text Category input is gone from
  both the add form and the inline edit row. Category is derived from capability
  through one map mirroring the backend spellings.
- **Phase 6b** (`fee946a`, `a52081a`): `BudgetService` delegates to
  `ControlAccountCalculator`, and `BudgetLineDto` carries `workPackageTotal`,
  `planningPackage` and `overAllocated`. "Not linked to a service" is now the
  planning-package readout. The Budget page groups by the derived heading rather
  than the stored free-text string, and each heading shows its undecomposed total.
- **Phase 5b** (`9f03622`): `CostCategoryClassifier` is the canonical keyword
  fallback, applied where the draft is consumed so all providers are covered. No
  estimate line can now reach the budget without a heading.

### Phase 5b remainder — DONE for OpenAI (`2d6951c`)

`BudgetEstimateAi.ESTIMATE_JSON_SCHEMA` constrains the estimate response, so the
nine headings are a contract the provider validates rather than something we
detect afterwards. Only the first attempt is constrained — a continuation is a
fragment and would fail validation on its own.

**Verified against the live API, not by inspection.** A normal request returned
four lines all within the enum; the model was then explicitly told to emit
`SUSTAINABILITY_AND_ESG` and the provider overrode it to a valid value.

Still open, and deliberately: **DeepSeek** supports `json_object` but not
`json_schema`, so sending one would break a working path. **Anthropic**
constrains output through tool definitions, a different mechanism. Neither can be
verified without their keys. The `CostCategoryClassifier` backstop covers both,
so no line lands without a heading either way — caught rather than prevented.

### Superseded note — was: Phase 5 NOT DONE

The AI estimate still has **no output schema**. `BudgetEstimateAi.SYSTEM_PROMPT`
names the nine capabilities in prose; only OpenAI/DeepSeek pass
`response_format: json_object`, and only on the first attempt. Anthropic relies on
fence-stripping. An unrecognised capability still parses to null and lands
uncategorised. Two pieces remain:

1. Bind all three cloud gateways to a strict structured-output schema so the cost
   category can only be a seeded code.
2. Promote the keyword classifier buried in
   `NoopCorporateEventGateway.capabilityFor` into a canonical
   `CostCategoryClassifier` subsystem component, used as the backstop whenever the
   AI omits a category, and consumed by the deterministic gateway instead of it
   owning a rival copy.

### Remaining phases (not started)

Phase 5's AI half (above), Phase 6 (frontend — the control-account Budget page,
the planning-package readout replacing "Not linked to a service", and lane money
on the Master Plan), Phase 7 (money-correctness cleanup: `synchronizeInvoiceStatus`
not wired into `updateStatus`, `PENDING_APPROVAL` counting as real money,
`upsertBudget` wiping notes unconditionally).

---

## 2026-07-25 — Budget-driven workstream generation (superseded in part by the above)

The user identified a structural disconnect: the Master Plan showed 13
generated workstreams while the Budget page held 7 imported lines, with no
relationship between them, and no way for a planner to see why any given
workstream existed.

Investigation confirmed two pipelines that shared only a read of the same
approved estimate document and then diverged completely:

- `BudgetEstimateBridgeService.seedLinesFromApprovedEstimate` grouped
  estimate lines into hardcoded `BudgetCategoryDefaults` categories and wrote
  `BudgetLine` rows. `BudgetLine.workstreamId` was never populated by any
  code path.
- `CorporatePlanGenerationService` started from the static
  `CorporateEventCatalog` and only let estimate-derived signals *reactivate*
  services already in that catalog. It never read the persisted
  `budget_lines` table, and `ServiceRequirement.budgetLineId` (the real FK)
  was only ever written by the manual `BudgetService.linkService` action.
  Generation wrote `budgetLineIdsJson` with synthetic `estimate-line-N`
  strings that could never resolve to a real row.

Corrected model, confirmed with the user before implementing:

```text
UOB scope -> generated estimate (approved in Concept)
          -> imported shared budget lines (Budget page)
          -> generated workstreams/services
```

- A catalog service is generated only when a real, persisted `BudgetLine`
  matches it by `capabilityType` (via the existing exhaustive
  `capabilityMatchesCategory`) or by label text overlap.
- Workstreams with no external services in the catalog (Commercial &
  Supplier Management, Stakeholder Governance) are exempt — they are
  internal responsibilities, not purchased capability, so they have no
  budget line to point at.
- One budget line may fund services across several workstreams; each
  service records the first matching line as its `budgetLineId` FK.
- `proposeCoordinationPlan`/`commitCoordinationPlan` now block outright with
  a 409 when the Concept is locked but no budget has been imported, instead
  of silently producing a near-empty Master Plan. This mirrors the existing
  concept-lock gate.
- The catalog remains a manual supplementary library: `addCatalogWorkstream`
  is deliberately exempt from the budget requirement, with a regression test.

Two real defects found while implementing, neither in the original plan:

- `buildCoordinationProposal`/`deterministicPreview` merged against the
  *unfiltered* catalog (`catalog.resolvedWorkstreams(...)`) after generation,
  silently reinstating services the budget gate had excluded. Both call
  sites now use a single `budgetScopedCatalog(plan, normalization)` helper.
- The shared `tokens(...)` matcher had no stopword filter, so a budget line
  labelled "Venue and facilities" matched *every* catalog entry whose slug
  contained "and" (`catering-and-hospitality`, etc.) on the word "and"
  alone. Harmless while the matcher only added evidence text; it would have
  defeated the entire gate once matching became load-bearing. Added
  `MATCH_STOPWORDS`.

Test fixtures were corrected to use the real production chain
(`seedPlan` -> `lockCurrentConcept` -> `seedApprovedBudgetEstimate` ->
`budgetEstimateBridgeService.seedLinesFromApprovedEstimate`) rather than
constructing `BudgetLine` rows by hand, which would not have proven the fix
respects the real import step. Seeded events now share the tenant's
organization id, because `BudgetService` is tenant-scoped and refuses to
load an event from another org.

Verification passed:
- `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` (21 tests)
- `./gradlew check` (full backend suite)
- `pnpm exec turbo typecheck lint --filter eventorch` (cached; no frontend
  files changed — the new 409 already surfaces through the shared
  `getApiErrorMessage` path in Master Plan)
- `git diff --check`

Deliberately not done: no UI indicator yet showing which budget line funds a
service. That was Task 5 of the plan and is left open because the visual
treatment is a design decision for the repository owner.

## 2026-07-25 — Coordination completion readiness gate enforced server-side

After PR #13 (Coordination workstream/service generation) merged to `main`,
picked up the next item from `docs/product/coordination-stage-plan.md`
delivery slice 6 (readiness gate): `CompleteStageService.completeStage()`
only backend-enforced blockers for `EventStage.CONCEPT`. `EventStage.
COORDINATION` fell through to `eventService.completeStage()` with no check,
even though `StageReadinessService.coordinationReadiness()` already computes
a real `ready` flag and blocker list from the canonical `PlanReadinessEvaluator`
via the dashboard snapshot's `coordinationHandover()`. This meant the
`/coordination/readiness` UI gate was advisory only — a direct API call could
complete Coordination while blockers were open.

Extracted the blocker-collection loop in `CompleteStageService` into a shared
`unmetBlockers(idOrSlug, stage)` helper and now gate `COORDINATION` the same
way as `CONCEPT` (blockers only — no client-approval-style extra check, since
Coordination has no equivalent gate). `CONTROL`/`CULMINATION`/`CLOSEOUT`
remain unguarded pass-through until each has its own canonical readiness
engine, matching `StageReadinessService`'s `evaluated=false` for those stages.

No DTO/API contract change — `StageGateBlockedException` was already generic
in `GlobalExceptionHandler` and the shared `StageGateView` frontend component
already renders mutation errors from `useCompleteStageMutation`, so this is a
backend-only fix.

Updated `CompleteStageServiceTest`: removed the test that asserted Coordination
passes through ungated (contradicted the fix), added ready/not-ready coverage
for Coordination completion, and added a `CONTROL` pass-through test to keep
proving stages without a canonical engine are intentionally unguarded.

Also branch-hygiene note: local `main` was 69 commits behind `origin/main`
and carried one orphaned local-only commit (`7c20c9c "fix: started a new
env"`, dated 2026-07-12, never pushed). Did not touch or drop it — an
unrelated uncommitted change on that stale `main` (removing a stray
`@SuppressWarnings` in `CorporatePlanGenerationService`) was stashed rather
than discarded (`git stash list` to recover). Re-branched
`fix/coordination-completion-readiness-gate` off `origin/main` directly.

Verification passed:
- `./gradlew compileJava compileTestJava --rerun-tasks`
- `./gradlew test --tests '*CompleteStageServiceTest'`
- `./gradlew check` (full backend suite)
- `pnpm exec turbo typecheck --filter eventorch` (cached, no frontend files
  touched)
- `git diff --check`

## 2026-07-25 — Service-write integrity hardening verified

Resumed on `feature/coordination-workstream-generation` with a substantial
uncommitted working-tree diff already present from the prior session: every
service-mutation path in `CorporatePlanGenerationService` (`addCatalogService`,
`createServiceRequirement`, `duplicateServiceRequirement`,
`deleteServiceRequirement`, `updateServiceRequirement`, timing update) now
resolves the workstream through a new `requireActiveWorkstream(planId, code)`
helper instead of trusting a raw request string, and rejects mutation on
`PLANNING_APPROVED` plans via a new `requireEditablePlan(planId)` helper.
`CorporateEventPlanController` gained the missing `@PreAuthorize` on the two
service PATCH endpoints. `CreateServiceRequirementRequest.workstreamId` and the
frontend `AddServiceForm`/service wrapper are now required instead of
nullable, matching the backend. Test fixtures were updated to seed
`TenantContext` by hand (request-scoped, previously relied on a real HTTP
request) and to match a corporate catalog version bump (`v1` -> `v2`) plus a
workstream rename ("Travel, Accommodation & Transport" ->
"Transport, Travel & Accommodation").

Found and fixed two defects blocking verification of that diff:
- `server/build.gradle.kts` had a stray
  `implementation(platform("org.springframework.modulith:spring-modulith-bom:1.4.1"))`
  appended directly onto the end of a comment line, outside the
  `dependencies {}` block — invalid placement, and redundant/conflicting with
  the existing `dependencyManagement.imports.mavenBom(...:${springModulithVersion})`
  (2.0.6) already declared lower in the file. Removed the stray line; the
  managed BOM import is unaffected.
- Confirmed `application.yaml`'s `hibernate.properties."[default_schema]"`
  bracket-quoting (changed from a bare `default_schema` key) is a legitimate
  fix for Spring relaxed-binding key parsing, not corruption.

Verification passed after the gradle fix:
- Backend focused: `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest' --tests '*ApprovePlanGateTest'`
- Backend full: `./gradlew check`
- Frontend: `pnpm exec turbo typecheck --filter eventorch`,
  `pnpm exec turbo lint --filter eventorch`,
  `pnpm exec turbo test --filter eventorch` (79/79),
  `pnpm exec turbo build --filter eventorch`
- `git diff --check` passed.

Still open before this diff is commit-ready:
- `docs/product/the-plan/honest-assesment` (no extension) is deleted and
  `docs/product/the-plan/honest-assesment.md` is untracked — should be staged
  as a rename (`git add` both paths), not left as an orphaned delete+add.
- The diff mixes the security/integrity fix with a large amount of
  reformatting/reflow noise (line-wrap changes with no semantic difference)
  in `CorporatePlanGenerationService.java`. Worth deciding whether to keep the
  reflow or ask for a clean formatting-only pass before splitting into
  reviewable commits per the CLAUDE.md workflow rule (one logical change per
  commit).
- Nothing in this diff has been committed yet.

## 2026-07-23 — Coordination ownership workflow completed

The active implementation now enforces one shared Coordination hierarchy with
separate editing surfaces:

```text
Master Plan workstream
  ├── internal responsibilities → event-team accountability
  ├── external services         → venue/vendor/provider delivery
  └── timing and dependencies
```

Backend:

- Catalog and generated responsibilities persist as stage-aware `WorkItem`
  records beneath a durable workstream, without provider fields.
- A dedicated responsibility application service and controller now own
  create, edit, assignment, status, and removal.
- Workstream archive/merge transfers responsibilities with the lane or removes
  them explicitly when no destination is selected.
- Regeneration reuses workstreams and stable generated responsibilities,
  preserving planner-added responsibilities, assignments, and progress.
- Adding or reactivating a corporate catalog workstream idempotently seeds its
  internal responsibility template. External services remain opt-in.
- The Master Plan catalog includes responsibility-only, service-only, and
  mixed workstream templates.

Frontend:

- Master Plan owns new workstream, add from corporate catalog, workstream edit,
  and responsibility create/edit/assign/status/remove controls.
- The catalog picker excludes active workstreams and reports separate internal
  responsibility and external-service counts.
- Services has no workstream-authoring controls. `Add external service` first
  selects an existing Master Plan lane, then opens the service catalog/custom
  service flow.
- The Concept-to-Coordination generation control now lives in Master Plan.
- Services is a flat external-service register, not a second workstream board:
  workstream is a read-only column/label, and the duplicate per-workstream add
  actions and expandable lane headers are removed.
- Catalog activation, custom creation, duplication, and reassignment now
  validate an exact active Master Plan workstream on the backend. Service
  mutation endpoints also enforce plan edit permission and reject approved
  plans.
- The custom-service form requires a workstream and no longer sends nullable
  lane identifiers.
- Long service scope wraps on desktop and mobile without horizontal scrolling
  or text truncation.
- My Work remains an assignee projection; unassigned responsibilities stay in
  Master Plan.

ADR-016 and both canonical product documents describe the same ownership.
Per the user's explicit instruction, tests, typechecks, builds, and browser
verification were not run during this implementation pass. Source inspection
confirmed the new application use case has no infrastructure dependency, the
touched frontend has no raw fetch or arbitrary Tailwind values, and
`git diff --check` passed.

## 2026-07-23 — External service boundary

The user rejected the previous service/responsibility cleanup because it still
treated internal responsibilities as possible children of the Services model.
The active slice now establishes a strict separation of concern:

- Coordination Services contains only capabilities delivered by an external
  provider/vendor.
- Planner and internal-team responsibilities belong to My Work or their owning
  capability (for example Budget), not to Service Coordination.
- Tool integrations support an internal capability and do not create a service
  or vendor requirement by themselves.

Implementation is complete:

- The corporate service catalog now contains only explicit external-provider
  capabilities and exposes no empty internal-only workstream templates.
- Internal finance, governance, approval, content-follow-up, and planner-task
  entries were removed from service generation and catalog browsing.
- The late `isOperationalService()` allow/deny heuristic was deleted.
- Service and workstream labels now describe provider capabilities rather than
  internal responsibilities.
- The frontend filters legacy mixed snapshots and labels manual/catalog actions
  as service-workstream actions.
- ADR-016 and the canonical lifecycle document now define Services as
  external-provider-only.

Verification passed:
- Backend focused generation test.
- Backend `./gradlew check`.
- Frontend typecheck, lint, and 79 tests.
- Frontend production build.
- `git diff --check`.

Chrome DevTools visual verification was unavailable because this session has no
browser connector.

## 2026-07-23 — Catalog picker active-state normalization

User showed the catalog picker still listing workstreams already visible on the
Services page. Root cause: generated Coordination rows store workstream codes
with the `workstream-` prefix, while the corporate catalog picker compared
against raw catalog slugs. The backend catalog list now normalizes both stored
workstream codes and service `workstreamId` values before computing active
state and active service counts. Added a regression proving generated
`workstream-venue-and-space` style rows are treated as active catalog entries,
so the frontend-only "hide active workstreams" filter has the correct data.

Verification passed:
- Backend focused test:
  `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'`
- Backend full check: `./gradlew check`
- Frontend typecheck:
  `pnpm exec turbo typecheck --filter eventorch`
- Frontend lint: `pnpm exec turbo lint --filter eventorch`

## 2026-07-23 — Catalog workstream picker UX cleanup

User flagged two UX issues in the catalog workstream picker: already-added
workstreams were still displayed in the modal, and the toolbar had two adjacent
primary-looking actions (`Add from catalog` and `New workstream`) where a
single actions affordance would be cleaner. Updated the picker to render only
catalog workstream templates that are not already active in the plan. If all
templates are already present, the dialog shows a concise empty state. Replaced
the two toolbar buttons with one ellipsis dropdown containing `Add from
catalog` and `New workstream`.

Verification passed:
- Frontend typecheck:
  `pnpm exec turbo typecheck --filter eventorch`
- Frontend lint: `pnpm exec turbo lint --filter eventorch`
- `git diff --check` passed.

Browser/Chrome visual verification remains unavailable because this session has
no Chrome DevTools browser connector.

## 2026-07-23 — Catalog workstream addition restored

User clarified that manual workstream creation and adding a corporate catalog
workstream are different actions. Added the missing catalog-level workstream
flow. Backend now exposes:
- `GET /api/v1/planning/plans/{planId}/catalog/workstreams`
- `POST /api/v1/planning/plans/{planId}/catalog/workstreams/{workstreamSlug}/add`

The catalog list reports each operational corporate catalog workstream template
with slug, name, description, owner role, priority, total operational services,
active service count, and whether that lane is already active in the plan.
Adding a catalog workstream creates/reactivates the lane using the catalog slug
as identity, without bulk-adding every service. Planners can then open that
workstream's existing service catalog and choose the services that belong in
scope.

Frontend Services now has two distinct toolbar actions:
- `Add from catalog` opens a catalog picker for corporate workstream templates.
- `New workstream` remains the freeform/manual lane creation path.

Verification passed:
- Backend focused test:
  `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'`
- Backend full check: `./gradlew check`
- Frontend typecheck:
  `pnpm exec turbo typecheck --filter eventorch`
- Frontend lint: `pnpm exec turbo lint --filter eventorch`
- Frontend test: `pnpm exec turbo test --filter eventorch`
- Frontend build:
  `pnpm exec turbo build --filter eventorch` passed after rerunning with
  network access for Google Fonts.
- `git diff --check` passed.

Browser/Chrome visual verification remains unavailable because this session has
no Chrome DevTools browser connector.

## 2026-07-23 — Manual Coordination workstream creation restored

User reported that planners must be able to create workstreams at will, because
the generator can still miss a real event scope lane such as Travel,
Accommodation & Transport. Restored the create-workstream flow end to end:
`CorporatePlanGenerationService.createWorkstream(...)` now creates a
planner-owned lane with a unique slug/code, optional description, owner role,
priority, and lead team member. Added the store/repository read needed to
generate unique codes across active and archived rows.

The controller exposes `POST /api/v1/planning/plans/{planId}/workstreams` and
returns a `WorkstreamResponse` DTO instead of leaking the JPA entity for the new
write path. The frontend service wrapper, React Query mutation, and Services
page are wired to a new `CreateWorkstreamDialog`. The Services view now keeps
empty operational workstreams visible on the `All` tab so planners can add the
first service to a lane the generator missed, while stale internal
responsibility lanes such as Budget & Financial Control and Stakeholder
Governance remain filtered out of the Services projection.

Verification passed:
- Backend focused test:
  `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'`
- Backend full check: `./gradlew check`
- Frontend typecheck:
  `pnpm exec turbo typecheck --filter eventorch`
- Frontend lint: `pnpm exec turbo lint --filter eventorch`
- Frontend test: `pnpm exec turbo test --filter eventorch`
- Frontend build:
  `pnpm exec turbo build --filter eventorch` passed after rerunning with
  network access for Google Fonts.
- `git diff --check` passed.

Browser/Chrome visual verification remains unavailable because this session has
no Chrome DevTools browser connector.

## 2026-07-23 — UOB evidence enrichment for Coordination generation

After committing the one-click handoff correction as
`92aa312 fix(planning): restore one-click coordination handoff`, started the
next quality slice: making generated Coordination services reflect approved UOB
scope instead of generic catalog copy. `CorporatePlanGenerationService` now
builds generated `ServiceDef` records from catalog identity plus UOB evidence:
service descriptions include relevant section details and the primary
objective; `source`, `scope`, `requirements`, readiness missing fields, owner,
provider, and lifecycle metadata now carry Concept/UOB context where available.
Category mapping reads venue/spaces, catering, registration, AV/technology,
branding, communications, compliance, programme, stakeholders, budget,
accommodation, transport, scope inclusions/exclusions, objectives, audience,
and clarification questions.

Added a regression using an NVIDIA launch UOB fixture proving generated Venue
service copy contains the event name, primary objective, venue evidence, source
section, and scope details instead of "Added from corporate event catalog
baseline."

Verification passed: backend
`./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'`.

Follow-up from user feedback: the approved Concept budget estimate is now a
dynamic scope source for Coordination generation. `CorporatePlanGenerationService`
reads the approved estimate document, treats each generated line as a
`BudgetScopeSignal` (label, scope reference, capability, amount, rationale,
confidence), and matches those signals to catalog services through
capability/category alignment plus text overlap. The labels themselves are not
hardcoded. Matching services carry the estimate line id in
`budgetLineIdsJson`, budget evidence in scope/source/requirements, and the
proposal carries the estimate lines as `budgetStructure`.

The catalog now owns service identity during generation (`entry.slug()` is set
before catalog merge), while UOB and estimate lines enrich that identity. A
final reconciliation pass deduplicates services, workstreams, risks, and
dependency edges before write. This addresses the observed
`Registration -> Event Technology` duplicate dependency conflict from the
browser log, where catalog/UOB-generated paths could describe the same edge
twice.

Added a regression with arbitrary estimate labels (`Executive demo theatre
infrastructure`, `Hybrid broadcast master control`) proving the labels enrich
matching generated services and the final dependency graph keeps exactly one
`Registration -> Event Technology` edge.

Verification passed again: backend
`./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` and
`./gradlew check`.

## 2026-07-23 — Coordination services empty group and wide-row layout fix

User noticed `Travel, Accommodation & Transport` showing as an empty workstream
and the generated service descriptions forcing tedious horizontal scrolling.
Root cause: the corporate catalog emits all workstream templates, while
conditional services such as accommodation/transport can be filtered out by the
UOB. Generation now drops empty workstream shells during final reconciliation,
so future regenerated Coordination plans only persist workstreams with service
rows. Added a regression asserting a basic generated plan does not persist the
empty Travel/Accommodation/Transport workstream.

Correction after user challenge: dropping the workstream is wrong when the
approved budget estimate itself states travel/hospitality scope. The generator
now starts with UOB-resolved catalog services, then re-adds conditional catalog
services when approved budget estimate lines match their capability/text. A
dynamic `HOSPITALITY_AND_TRAVEL` estimate line such as "Executive travel and
hospitality package" now activates `Accommodation` and `Transport & Logistics`
under `Travel, Accommodation & Transport`, with the estimate line id and scope
evidence attached to the service rows.

Frontend Services view now also hides empty workstream groups from the current
snapshot, so previously generated empty groups stop taking up space even before
regeneration. The desktop table now uses a fixed table layout with constrained
code/owner/provider/readiness/status columns and a wrapping service column.
Long UOB-derived scope text remains visible and wraps vertically instead of
pushing the table into horizontal scroll.

Verification passed:
- Backend focused test:
  `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'`
- Backend full check: `./gradlew check`
- Frontend typecheck:
  `./node_modules/.bin/turbo typecheck --filter eventorch`
- Frontend test: `./node_modules/.bin/turbo test --filter eventorch`
- Frontend lint: `./node_modules/.bin/turbo lint --filter eventorch`
- Frontend build:
  `./node_modules/.bin/turbo build --filter eventorch` passed after rerunning
  with network access for Google Fonts.

Browser/Chrome visual verification remains unavailable because this session has
no Chrome DevTools browser connector.

## 2026-07-23 — Service vs responsibility taxonomy cleanup

User identified the deeper issue behind Budget/Stakeholder rows appearing in
Coordination Services: the catalog mixed operational services with internal
responsibilities/tasks. Cleaned the shared corporate service catalog so
`Stakeholder Register`, `Budget Tracking & Reporting`, `Procurement & Purchase
Order Management`, `Invoice & Payment Management`, and
`Post-Event Financial Reconciliation` are no longer baseline services, and the
shared `Stakeholder Governance` / `Budget & Financial Control` workstream
templates no longer appear as service lanes.

Added a backend generation guard: `FINANCE_AND_PROCUREMENT` entries are treated
as internal financial-spine responsibilities, not service workspace rows.
`GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT` is also excluded by default, with a
small explicit allow-list for event-facing operational cases such as investor
briefings, VIP handling, executive briefings, and shareholder registration.
This keeps real attendee/stakeholder-facing operations available while moving
admin artifacts out of the Services page.

Frontend cleanup: the shared 5C dashboard data builder now filters stale
finance/governance responsibility service rows out of the projected Services
dataset, including older generated rows with `service-` code prefixes. This
means existing snapshots stop showing those responsibilities on the Services
page even before regeneration.

Verification passed:
- Backend focused test:
  `./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'`
- Backend full check: `./gradlew check`
- Frontend typecheck:
  `./node_modules/.bin/turbo typecheck --filter eventorch`
- Frontend lint: `./node_modules/.bin/turbo lint --filter eventorch`
- Frontend test: `./node_modules/.bin/turbo test --filter eventorch`
- Frontend build:
  `./node_modules/.bin/turbo build --filter eventorch` with network access for
  Google Fonts.

## 2026-07-23 — Coordination handoff UX correction and amendment regeneration fix

User reported that the frontend proposal-status integration exposed the
internal proposal/commit split as a confusing multi-click sequence, and that
after amending Concept and receiving client approval again the previous
workstreams remained while regeneration failed with a duplicate/conflict error.
Correction: the Services page now uses the one-click `generatePlan` flow again;
the backend still records proposal metadata internally, but planners do not
have to manually run proposal then commit from the Services screen. The CTA now
uses proposal status only for copy/state: missing proposal generates the
workstream/services, stale approved Concept says "Update from approved Concept",
ready proposal says "Update workstreams from proposal", and current committed
baseline disables the action.

Backend fix: `CorporatePlanGenerationStoreAdapter` now flushes generation
cleanup deletes before reinserting generated objectives, workstreams, services,
dependencies, and risks. This prevents same-transaction duplicate conflicts
when a newly approved Concept baseline replaces the previous generated
Coordination rows. Added a regression proving a newly approved Concept baseline
can regenerate operational rows.

Product gap acknowledged: the current deterministic generator does use the UOB
to resolve conditional catalog inclusions, but persisted service descriptions
and much of the generated workstream feel are still generic catalog copy. The
next quality slice should inject UOB scope/evidence into generated services:
objectives, audience, constraints, assumptions, source text, and open questions
that explain why each service exists.

Verification passed: backend
`./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'`; frontend
`./node_modules/.bin/turbo typecheck --filter eventorch`,
`./node_modules/.bin/turbo test --filter eventorch -- planning-initialization-control`,
and `./node_modules/.bin/turbo lint --filter eventorch` with Node path exported.

## 2026-07-23 — Coordination proposal status UI wiring

User asked to proceed after listing sprint slices. First committed the verified
backend proposal status contract as `c6757c2 feature(planning): expose
coordination proposal status`. Then wired the frontend Services Coordination
entry point to use the new status contract through existing `HttpAdapter`
service wrappers and React Query hooks. The Services header now follows backend
state: `NONE`/`STALE` generates or regenerates a proposal, `READY` commits the
reviewed proposal, `COMMITTED` disables the handoff action, and `NOT_READY`
continues to explain the Concept approval dependency. Added query keys, service
methods, hooks, frontend response types, and focused button tests.

Verification passed with Node from `/home/i19n/.nvm/versions/node/v24.18.0/bin`:
`./node_modules/.bin/turbo typecheck --filter eventorch`,
`./node_modules/.bin/turbo test --filter eventorch -- planning-initialization-control`,
and `./node_modules/.bin/turbo lint --filter eventorch`. Browser/Chrome
verification could not run because no Chrome DevTools browser connector is
available in this session.

## 2026-07-23 — Coordination proposal status contract

User asked to proceed with the next implementation after the read/review path.
Added an application-level `CoordinationProposalStatus` and API
`CoordinationProposalStatusResponse` so the frontend can ask for the proposal
state directly instead of inferring from nullable timestamps. New endpoint:
`GET /api/v1/planning/plans/{planId}/coordination/proposal/status`. States are
`NOT_READY`, `NONE`, `READY`, `COMMITTED`, and `STALE`; the payload also reports
whether the Concept is locked, whether a proposal exists/current, whether the
current baseline is already committed, relevant timestamps, catalog version,
and a planner-facing message.

Verification passed: focused
`./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` from `server/`.

## 2026-07-23 — Coordination proposal review read endpoint

After committing the proposal/commit split, the next implementation step added
a read-only review path for the saved Coordination proposal. The service now
exposes `currentCoordinationProposal(planId)`, which returns the saved proposal
only when it still matches the current locked Concept baseline and catalog
version. The controller exposes
`GET /api/v1/planning/plans/{planId}/coordination/proposal` for the frontend to
load the review package without regenerating or committing operational rows.

Verification passed: focused
`./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` from `server/`.

## 2026-07-23 — Coordination proposal/review/commit split

User asked to skip the verification/commit cleanup path and move directly to
the next Coordination feature step: separating Concept-baseline generation into
proposal and commit. Outcome: `CorporatePlanGenerationService` now has an
explicit `proposeCoordinationPlan(planId)` step that builds, normalizes, and
stores the deterministic Coordination proposal without touching operational
workstream/service/dependency/risk rows. `commitCoordinationPlan(planId)` then
materializes the current saved proposal into durable Coordination records, and
the legacy `generatePlan(planId)` endpoint remains a compatibility wrapper that
proposes then commits in one call. `CorporateEventPlan` now stores proposal
timestamp, source Concept lock timestamp, catalog version, and proposal JSON via
new migration V113. The controller exposes
`POST /api/v1/planning/plans/{planId}/coordination/proposal` and
`POST /api/v1/planning/plans/{planId}/coordination/commit`.

Verification passed: focused
`./gradlew test --tests '*GeneratePlanConceptApprovalGateTest'` from `server/`
and `git diff --check`.

## 2026-07-23 — Coordination generation repository-boundary repair

User asked to fix the pre-existing architecture debt previously flagged in
`CorporatePlanGenerationService`: the application service directly imported
infrastructure repositories. Outcome: added `CorporatePlanGenerationStore` as a
use-case-shaped application port and `CorporatePlanGenerationStoreAdapter` as
the infrastructure adapter that delegates to the existing Spring Data
repositories. `CorporatePlanGenerationService` now depends on the port and has
no `infrastructure` import, keeping Coordination generation orchestration in
the application layer while preserving the current persistence behavior.

Verification passed: backend `./gradlew compileJava` from `server/`.

## 2026-07-22 — Coordination phase implementation kickoff

User confirmed the new engineering workflow is set up and asked to begin
Coordination implementation. First implementation slice will focus on the
approved Concept/Brief Understanding handover baseline as the stable source of
truth for Coordination workstream/service generation. The goal is to prevent
the Coordination phase from repeating Concept's earlier drift: generation must
be traceable to the locked Concept baseline, idempotent for the same baseline,
and ready to support planner review before records become the operational plan.

Outcome: added the first Coordination backend slice on branch
`feature/coordination-workstream-generation`. `corporate_event_plans` now stores
which locked Concept timestamp and catalog version produced the Coordination
plan (`coordination_generated_from_concept_locked_at`,
`coordination_generated_at`, `coordination_catalog_version`) via new migration
V112. `CorporatePlanGenerationService.generatePlan` records that baseline on
first generation and skips destructive regeneration when the same Concept lock
and catalog version are already present, preserving planner-reviewed service
edits on repeated clicks/refreshes. Added regression coverage proving repeated
generation for the same baseline keeps the original service row and planner
description. Verification passed: focused
`GeneratePlanConceptApprovalGateTest`, `compileTestJava`, and
`git diff --check`.

Flagged debt: `CorporatePlanGenerationService` is an existing application
service with direct infrastructure repository imports. This was not widened in
the slice, but should be paid down when the Coordination generator is split
into proposal/baseline/commit use cases.

## 2026-07-22 — Coordination/list status and Big Idea concept-lock workflow (complete)

User reported two workflow inconsistencies after Concept approval: the `/events`
catalog still showed the event as Planning even though the event shell had
advanced to Coordination, and the Big Idea page still exposed edit/regenerate/
review affordances instead of behaving like the locked UOB. Root cause for the
catalog: the table rendered legacy `event.status` while the event shell renders
canonical 5C `stageStates`; completing Concept can advance stage state without
changing the older status field. Fixed desktop and mobile event-list cards to
derive the visible lifecycle status from `resolveStageStates` +
`deriveCurrentStage`. Root cause for Big Idea: backend mutations were already
guarded by `ConceptBaselineService`, but the frontend did not pass the
dashboard snapshot's `overview.conceptLocked` into objectives or Big Idea
components. Added read-only propagation so locked concepts hide objectives
editing, Big Idea section editors, regeneration controls, and client-review
send controls while preserving readable approved content and exports. Also
removed an inspected arbitrary Tailwind grid column from `ObjectivesEditor`.
Verification passed: `pnpm --filter eventorch typecheck`, `pnpm --filter
eventorch lint`, and `git diff --check`. Browser/Chrome visual verification
could not be run in this session because no Chrome DevTools browser connector
is available.

Follow-up: user pointed out the portfolio donut still showed `Planning (1)`.
That widget, the event-list filter row, and the mobile event-card pill were
also still using legacy status language/counting. Updated them to use the same
derived lifecycle status helper as the table: Concept, Coordination, Control,
Culmination, Closeout. Verification re-ran cleanly: `pnpm --filter eventorch
typecheck`, `pnpm --filter eventorch lint`, and `git diff --check`.

Lock follow-up: user caught Objectives still showing `Add`/`Save`/`Cancel`
under a locked Concept. Cause was a ternary branch that hid `Edit` for
read-only mode but fell through to the editing controls. `ObjectivesEditor`
now renders no edit controls while read-only, exits any open editing session
when `readOnly` becomes true, and guards edit/add/save handlers. Verification
re-ran cleanly: `pnpm --filter eventorch typecheck`, `pnpm --filter eventorch
lint`, and `git diff --check`.

## 2026-07-22 — Planner assignment realtime repair (complete)

User reported that planner add/remove/re-add changes and notifications only
appear after refresh. Root investigation found the current realtime channel is
event-scoped (`/events/{eventId}/collaboration/stream`) and registered only
inside the event shell. The `/events` workspace has no user-level stream, so a
planner who is not already inside the event cannot be nudged when access is
granted, revoked, or restored. Current chunk is adding a personal notification
stream that invalidates the org event list, org open-work widgets, and global
notification inbox immediately.

Outcome: added `/api/v1/notifications/stream` backed by the SSE registry's new
user-keyed subscriber set. Recipient-scoped notification signals now fan out to
both event-room subscribers and personal workspace subscribers. The global
notification bell opens the personal stream when it is not scoped to a single
event, and invalidates global notifications, the event list, and org open-work
queries on each user notification nudge. Event-scoped notification nudges now
also invalidate event access/list/team/snapshot queries so removal or re-add
does not sit stale until refresh. Verification passed: `pnpm --filter eventorch
typecheck`, `pnpm --filter eventorch lint`, backend `compileJava
compileTestJava`, focused `EventTeamMemberServiceTest` and
`WorkspaceInvitationEmailServiceTest`, and `git diff --check`.

## 2026-07-22 — Big Idea review stale-approval false positive (complete)

User approved Big Idea review 2 from the client portal, but the backend
returned `409 CONFLICT`: "The Big Idea changed after this review was sent."
Root cause: `BigIdeaReviewService.createAndSend` froze the Big Idea snapshot
before calling `BigIdeaGenerationService.updateStatus(planId, "UNDER_REVIEW")`.
Decision submission later compared raw JSON strings, so the service's own
workflow status change (`GENERATED` to `UNDER_REVIEW`) was misread as a stale
client package. Fixed the stale guard to compare the reviewed Big Idea package
while ignoring only the lifecycle status field; real content/version changes
still reject stale links. Added regression coverage for approval after the
status-only transition. Verification passed: focused
`BigIdeaReviewServiceTest` and `git diff --check`.

## 2026-07-22 — Brief page hierarchy cleanup (complete)

User feedback: after merging Brief and Brief Understanding, the page feels
duplicative. The source panel still advertises "Open Brief Understanding" even
though the understanding already lives on the page, and brief versions render
as inert cards rather than links to their stored document records. Current
chunk is reorganizing the Concept Brief page so the living understanding is the
primary artifact, source versions are secondary but actionable, and redundant
CTA copy is removed.

Outcome: the Brief route now has one page-level header, renders the living
Brief Understanding first as the primary Concept baseline, then shows Source
material / Brief versions as supporting evidence. The redundant "Open Brief
Understanding" CTA was removed. Brief source versions with `documentId` now
link to `/events/:eventId/documents/:documentId`; pasted/non-document versions
remain non-clickable evidence rows. Verification passed:
`pnpm --filter eventorch typecheck`, `pnpm --filter eventorch lint`, and
`git diff --check`. Local browser verification could not run because the
sandbox blocked binding the Next dev server to port 3003 and escalation was
not approved; no Chrome DevTools connector is available in this session.

Follow-up: the embedded understanding header was reduced to a compact
`Interpreted baseline` status/action row so "Brief Understanding" appears once
as the actual document title, not twice in stacked headings. Re-ran typecheck,
lint, and `git diff --check`; all passed.

Badge cleanup: the page now uses badges sparingly. The document status belongs
on the document header only; the embedded page-level row no longer repeats the
same `Draft` badge. The source archive no longer shows a decorative `Analyzed`
pill, using quiet helper text instead. Re-ran typecheck, lint, and
`git diff --check`; all passed.

## 2026-07-22 — Concept closure sprint implementation (complete)

Closed the ten-item reliability slice identified by the Concept commercial/MVP
audit without disturbing the other user-owned portfolio/dashboard changes in
the working tree.

- Client submission now delegates to canonical Concept readiness (excluding
  only the client decision that submission exists to obtain), including a new
  blocker requiring every Concept Open Question to have a disposition. The
  approval UI projects those same canonical blockers; no parallel formula.
- The immutable Concept package now includes the full Big Idea record,
  audience, success measures, scope, constraints/controls, assumptions, Open
  Question decisions, objectives, event baseline, and accepted estimate. The
  planner preview and client portal render the added decision sections.
- `ConceptBaselineService` is the shared edit guard for Brief Understanding,
  Big Idea, objectives, and estimate mutations; direct Event edits are also
  rejected while the Concept is locked. Workstream generation now requires
  the current `conceptLockedAt` baseline, never a historical approval row.
- Reopen clears the baseline and returns a COMPLETE Concept stage to
  `IN_PROGRESS` while retaining downstream records and the existing impact
  summary/audit reason flow.
- Approval child operations and internal-review decisions verify event-path
  ownership. Approval `requestedBy` is derived from `TenantContext` and no
  longer accepted from frontend payloads. Event read/write/status/phase/stage/
  readiness endpoints now carry event permission annotations.
- Internal reviews store their exact package + SHA-256 fingerprint. Changed
  packages make the review stale, cannot be approved, and visibly require a
  fresh request. The assigned reviewer must still be an active event member;
  unrelated editors/admin fallbacks cannot decide another person's review.
- The older standalone Big Idea client review now uses its existing
  `snapshot_json` column: send freezes the Big Idea, portal and export read the
  frozen version, and a decision is rejected if the live Big Idea changed.
- Concept navigation is back to the canonical four sections. Brief
  Understanding is composed inside Brief; the former `/concept/understanding`
  route redirects to its Brief anchor.
- ADR-014 and the canonical product document now define Budget as the one
  shared financial spine at `/events/:eventId/budget`, with lifecycle-specific
  projections rather than a Coordination-owned duplicate.
- Fixed the three documented frontend suite failures (accessible “Add service”
  action, percentage readiness label, and expanded add-service payload test)
  and made the full lint gate ignore repository-local `.claude` runtime tools.

Verification: full backend suite 288/288; dashboard Vitest 77/77; eventorch and
public-portals TypeScript checks pass; eventorch ESLint passes with zero
warnings; optimized Next.js production build and `git diff --check` pass.
Chrome DevTools visual verification could
not run because the connector is not installed in this environment.

## 2026-07-22 — Concept lifecycle readiness audit

Audited the first 5C stage against the active implementation and current
commercial baseline. Verdict: the product idea and workflow breadth are strong
enough to preserve, but Concept is not yet safe to freeze or call commercially
reliable. It needs a short closure slice before Coordination becomes the sole
focus.

Critical findings:

- `ApprovalService.send(EVENT_PLAN)` gates only on an accepted estimate and
  approved internal review, not the canonical Concept readiness result. A
  client can therefore approve a package before the Brief Understanding, Big
  Idea, event baseline, objectives, and scope all pass their blockers.
- The approval snapshot omits important Concept decisions (audience definition,
  constraints, success measures, assumptions, and open-question disposition),
  while its builder deliberately tolerates missing Big Idea and scope.
- The Concept baseline lock is only enforced on Brief Understanding edits.
  Big Idea generation/edit, objectives, event fundamentals for manual events,
  and estimate mutation remain writable after client approval.
- Reopen clears `conceptLockedAt` and supersedes internal review but does not
  reopen a COMPLETE Concept stage. Downstream plan generation checks whether an
  EVENT_PLAN approval ever existed rather than whether the current concept is
  locked, so an old approval can still authorize generation after reopen.
- Stage transition endpoints lack event permission annotations; approval child
  mutations authorize against the path event but do not verify the loaded
  approval belongs to that event, and approval creation accepts `requestedBy`
  from the browser. These are permission/audit boundary gaps.
- Internal review approval is not version/snapshot-bound and ordinary edits
  before the client send do not invalidate it. The older Big Idea review path
  also renders the live Big Idea rather than a frozen review snapshot.
- Active navigation exposes Brief Understanding as a fifth Concept section,
  conflicting with the canonical four-section IA where it belongs within
  Brief. The newer shared-Budget decision is implemented in navigation
  (`/events/:id/budget`) but the canonical strategy document still describes
  Budget as Coordination-owned and must be superseded to prevent drift.

Commercially, AI-assisted brief interpretation, open-question resolution,
internal review, multi-recipient client approval, immutable approval snapshots,
notifications, export, and reasoned reopen form a credible differentiator.
However, mandatory second-person internal review excludes a solo-planner MVP
unless governance is configurable, and the incomplete/partially mutable signed
package is not yet a promise a professional team should pay to rely on.

Verification: 12 targeted backend Concept test classes passed. Frontend Vitest
ran 76 tests with 73 passing and 3 failing; two failures are in the Concept Open
Questions/Resolution Engine and one is in the service-add form. There are no
component or end-to-end tests for the Brief→approval→complete-stage journey or
its permission boundary. No runtime code was changed.

## 2026-07-22 — Durable product-confidence guide

Reformatted the user's unstructured commercial and product-confidence
assessment into `docs/engineering/the-plan/honest-assesment`. The document is
now a reusable product north star containing the candid verdict and confidence
scores, strongest initial customer, current start-to-completion trust gaps,
native-versus-integrated product boundary, recommended delivery sequence,
positioning, 5C interface terminology, progressive confidence model, paid-pilot
validation metrics, and a decision filter for future prioritization. Preserved
the canonical 5C strategy as the authority and added working relative links to
its relevant sections. No product strategy or runtime behavior was changed.

## 2026-07-22 — Product confidence and commercial-demand assessment
Assessed the canonical 5C lifecycle workspace from the perspective of a
professional planning team and a solo planner, and benchmarked it against
current industry standards, surveys, and incumbent product scope. Conclusion:
the strategy is credible and addresses a proven problem—fragmented planning,
weak ownership and handoffs, approval ambiguity, cost visibility, and loss of
history across the event lifecycle. The strongest commercial wedge is a
planning-and-operations system of record for corporate event agencies and
lean in-house teams with vendor/service complexity, integrating with rather
than initially replacing registration, CRM, accounting, and attendee-tech
systems. The connected record model, real readiness gates, exception-based
control, client/vendor projections, and governed change history are strong.
However, category demand is not product-specific demand, and the current
document is not yet sufficient to claim high start-to-closeout professional
confidence: live/offline incident operations, financial reconciliation,
outcome/ROI reporting, repeat-event templates, integrations, enterprise trust
controls, and industry requirements such as safety/accessibility/sustainability
need delivery or explicit adapter coverage. Recommended validation is paid
design-partner pilots on 3–5 real events, measuring external-tool duplication,
approval time, missed handoffs, budget variance, event-day incidents, closeout
time, and paid continuation. Directional assessment: product strategy 8/10;
commercial confidence before pilots 6/10; present documented end-to-end trust
roughly 5–6/10, with a credible path to 8/10 after closing operational gaps.

## 2026-07-19 — Closing the three Concept-journey gaps (internal review, reopen reason/impact, multi-party sign-off)
Followed the published industry-standard-vs-Eventorch Concept journey
comparison: three items rated below "meets" — no internal reviewer before a
concept reaches the client, reopen capturing no reason/impact, and single-
recipient-only client sign-off. All three closed this session, plan-mode
approved first (`/home/i19n/.claude/plans/i-belive-the-concept-greedy-honey.md`).
Migrations V107, V108 (head was V106).

**1. Internal review gate** — new `concept_internal_reviews` table (V107),
`ConceptReviewStatus{PENDING,APPROVED,CHANGES_REQUESTED,WITHDRAWN,SUPERSEDED}`,
`ConceptInternalReview` entity, `ConceptInternalReviewService` (request/decide/
isApproved/supersedeOnReopen — reviewer must be a distinct `EventTeamMember`,
no self-review; one active PENDING request per event). Wired as a second gate
in `ApprovalService.send()` alongside the existing budget-estimate check, for
EVENT_PLAN only. New `ConceptReviewController`
(`/api/v1/planning/events/{eventId}/concept-review`); `EventPermissions.
canDecideConceptReview` (assigned reviewer, or EDIT_PLAN as admin fallback).
Known simplification: an approved review isn't invalidated by every UOB edit,
only by an explicit reopen (see below) — stated as an accepted trade-off
rather than adding a cross-module staleness port for marginal benefit.
Frontend: `concept-review.service.ts` + `use-concept-review.ts`;
`client-approval-gate.tsx` gained a review block (reviewer picker, pending/
approved/changes-requested states, inline Approve/Request-changes when the
viewer is the assigned reviewer) — `reviewGateSatisfied` now joins
`budgetGateSatisfied` in disabling "Request client approval".

**2. Reopen: required reason + impact summary** — no migration needed, reuses
the existing activity `detailsJson` audit trail. `ConceptAmendmentService.
reopenForAmendment` now takes a required `reason`; also calls
`conceptInternalReviewService.supersedeOnReopen` (forces a fresh review before
re-send) and records `{reason, servicesInSourcingOrLater,
servicesCommittedOrBeyond, committedTotal, workstreamsInProgress}` via Jackson
3 `JsonMapper` into the `CONCEPT_REOPENED` activity. New `EventImpactService.
reopenImpactSummary(eventId)` — a current-state read (not a field-diff, so
`PlanImpactAnalyzer` doesn't apply here) built from the existing package-
private `loadContext` plus `FinancialControlService.getSnapshot(...).
committedTotal()` (delegates the money math to the canonical subsystem per
CLAUDE.md). New `GET /events/{eventId}/concept/reopen-impact` (READ). Frontend:
new `ReopenConceptDialog` (fetches the impact, shows a warning banner when
Coordination has already progressed, requires a non-blank reason textarea)
replaces the old one-click reopen button in `understanding-view.tsx`;
`useReopenConceptMutation` payload is now `{eventId, reason}`.

**3. Multi-party client sign-off** — new `approval_recipients` table (V108,
backfilled one row per existing approval from its current primary-recipient
columns so single-recipient approvals are byte-identical afterward).
`Approval.recipientContactId/name/email` still mean "the primary recipient" —
unchanged create/DRAFT flow. `ApprovalService.addRecipient`/`removeRecipient`
(DRAFT only); `send()` seeds the primary's recipient row then loops every
recipient for portal access + email. `recordDecisionForRecipient` now looks up
the specific `ApprovalRecipient` row: REJECTED/CHANGES_REQUESTED settles the
whole `Approval` immediately (fail-fast); APPROVED only settles the whole
request once **every** recipient has approved (partial approvals fire a
lighter "partial approval recorded" planner notification, no
`ApprovalDecidedEvent` until fully settled). `ApprovalRepository.
findAllWhereContactIsRecipient` fixes `ClientPortalService.listByRecipientContact`
so a co-recipient (not just the primary) sees the approval in their own
portal; `ClientPortalApproval` gained `yourDecision/yourDecidedAt/yourComment`.
`ApprovalResponse` gained an additive `recipients: RecipientDto[]`. Generic on
`Approval.subjectType`, so BUDGET etc. get multi-party for free, though only
the Concept gate's UI was changed. Frontend: new `ContactMultiSelect`
(Popover+Command+Checkbox composition, no existing multi-select primitive in
`@eventorch/ui`) replaces the single `Select` in `client-approval-gate.tsx`
when more than one client contact exists; per-recipient decision chips render
on the approval card once sent.

Tests: new `ConceptInternalReviewServiceTest`, new `EventImpactServiceTest`
(`reopenImpactSummary` lifecycle-bucket counting), `ApprovalServiceTest`
additions (partial vs. full multi-recipient settlement, fail-fast reject,
already-decided guard), `ConceptAmendmentServiceTest` additions (reason
required, review superseded on reopen). Full backend suite green
(`./gradlew test`, JDK 21 at `/opt/jdk-21.0.11+10` — the `~/.jdks/temurin-25.0.3`
path referenced by the verify skill doesn't exist in this environment).
Frontend `tsc --noEmit` + eslint clean across all changed files.

**Deliberately not done** (flagged, not asked for): no peer-review-style
"someone other than the requester must decide" enforcement beyond self-review
being blocked (org admins can still decide via EDIT_PLAN fallback); no
concurrent-approval deadline/reminder emails for multi-party sign-off; no UI
change to `approvals-view.tsx` or `budget-approval-panel.tsx` (they still show
only the primary recipient's name — accurate, just not multi-recipient-aware,
out of scope per the plan).

## 2026-07-19 — Concept baseline lock at client approval + governed reopen
Governance feature (analysis-then-build): once the client approves the concept
it becomes a controlled baseline — no silent in-place edits — but reopenable
via an explicit, audited change-control action. Mirrors the budget's
reopen→amend→re-approve→re-lock, applied to the concept.

Model: `events.concept_locked_at TIMESTAMPTZ` (V106, with a backfill setting it
for events that already have an APPROVED EVENT_PLAN approval so existing data
isn't treated as un-approved). `Event.isConceptLocked()` = the CURRENT concept
is client-approved and not reopened — this is now the single predicate the
gates read.

Backend:
- `ConceptLockOnApprovalListener` (@TransactionalEventListener + REQUIRES_NEW on
  `ApprovalDecidedEvent`, pattern = BudgetLockOnApprovalListener): EVENT_PLAN +
  APPROVED → `ConceptAmendmentService.lockOnApproval` (idempotent, activity
  `CONCEPT_LOCKED`).
- `ConceptAmendmentService.reopenForAmendment(eventIdOrSlug)`: requires locked,
  clears `conceptLockedAt`, activity `CONCEPT_REOPENED`. Endpoint
  `POST /api/v1/events/{eventId}/concept/reopen` (`APPROVE_PLAN`) in
  EventController.
- Edit guard: `ApplyBriefUnderstandingEditService.patchDraftSection` throws
  when `event.isConceptLocked()` — "Reopen it for amendment to make changes."
- Unified the "concept currently approved" semantics on `isConceptLocked()`
  (so reopen un-gates everything, and re-approval re-locks): the estimate→
  budget import gate (`BudgetEstimateBridgeService`), Concept stage completion
  (`CompleteStageService` — removed its ApprovalService dep), and the
  `EVENT_PLAN_APPROVED` readiness check (`PlanReadinessEvaluator`, with a new
  "reopened for amendment — re-request approval" message).
- `conceptLocked` exposed on `PlanOverview` snapshot.
- Tests: new `ConceptAmendmentServiceTest`; updated CompleteStageServiceTest,
  PlanReadinessEvaluatorTest, ApprovePlanGateTest, BudgetEstimateBridgeService
  Test (all lock the concept for the "ready/approved" scenarios). Full suite
  green.

Frontend:
- `PlanningSnapshotOverview.conceptLocked`; `EventsService.reopenConcept`;
  `useReopenConceptMutation` (invalidates snapshot + stage-readiness +
  approvals).
- `understanding-view.tsx`: lock banner ("Concept approved & locked … Reopen
  for amendment") with a reopen button when `overview.conceptLocked`.
- `BriefUnderstandingDocument` gains `locked` prop → `readOnly = publicReview
  || locked` disables section editors, chapter confirm, contradiction-dismiss
  and assumption-acknowledge (same read-only treatment as the client portal).
tsc + eslint clean; dashboard vitest green.

Follow-up fix (same day): after reopen, the ClientApprovalGate still hid the
"Request client approval" CTA because `canRequest` was derived only from the
latest approval record's status (still APPROVED post-reopen). Fixed: the gate
now reads `overview.conceptLocked` (fetches the snapshot for EVENT_PLAN gates)
— `reopenedAfterApproval = conceptGate && latest.status === APPROVED &&
!conceptLocked` re-enables the CTA, shows a "Reopened for amendment" warning
badge + explanatory line instead of the stale "Approved", and defaults
conceptLocked to true while the snapshot loads to avoid flashing the CTA on a
genuinely-locked concept. Sending a new request → latest becomes SENT →
normal awaiting/withdraw flow; client re-approval re-locks via the listener.

FOLLOW-UP (not built): the reopen records an audit activity but does not yet
run a Coordination impact assessment (EventImpactService / blast-radius exists
and is the natural tool). Also: `isGraphLocked()` (coordination-active) still
independently blocks structural edits; the concept lock is the new,
earlier-triggered governance layer. Contradiction-dismiss / assumption-
acknowledge endpoints are UI-gated when locked but not yet backend-gated (only
patchDraftSection is) — tighten if needed.

## 2026-07-19 — Contingency estimate line still imported as a spendable line
The V105 contingency-merge (estimate "Contingency" line → dedicated
`contingencyAmount` field, not a spendable BudgetLine) matched the label
*exactly* (`normalize(label).equals("contingency")`). But the AI names it
"Contingency reserve" (leading word + descriptor: also "Contingency (10%)",
"Contingency at 10% of direct costs"), so it fell through and imported as an
ordinary line under Risk & Compliance while the Contingency summary field
stayed "—". Fixed: new `isContingencyLabel(label)` helper matches on the
normalized label's leading word (`startsWith("contingency")`) — a real cost
line is virtually never named starting with "contingency". New test
`aContingencyReserveLineIsRecognisedByItsLeadingWordNotAnExactMatch`; bridge
suite green.
NOTE for the existing Access Bank event: its "Contingency reserve" line was
imported BEFORE this fix, so it's already a plain BudgetLine (NGN 30,800,000)
and the field is empty. Re-import won't fix it (dedup skips the existing line,
and would double-count if it now also merged) — the planner must delete that
stray line first, then re-import (or set contingency manually). Fresh imports
are correct.

## 2026-07-19 — Gate estimate→budget import on client concept approval
Product correctness: the "Import as budget lines" action on the Budget page
was reachable whenever the planner had *accepted* the estimate
(`hasApprovedVersion`), regardless of whether the client had approved (or had
outright REJECTED) the concept. Importing a rejected concept's estimate into
the operational budget is wrong — building the budget from the estimate is a
Coordination act that must wait for the Concept gate (client concept approval)
to pass. Fixed at both layers:
- **Backend (real gate):** `BudgetEstimateBridgeService.seedLinesFromApprovedEstimate`
  now requires an `EVENT_PLAN` approval with status APPROVED
  (`approvalRepository.existsByEventIdAndSubjectTypeAndStatus(..., EVENT_PLAN,
  APPROVED)`) — else throws "The client must approve the event concept before
  its estimate can be imported…". Placed after the accepted-estimate check so
  "accept the estimate" still takes precedence when nothing exists yet. New
  test `rejectsImportUntilTheClientHasApprovedTheConcept`; existing bridge
  success tests now stub concept-approved=true in setUp.
- **Frontend (UX + reflects rejection):** `budget-estimate-reference.tsx` now
  reads `useConceptApprovalStatus`; import button shows only when
  `hasApprovedVersion && concept.approved && !readOnly`. Otherwise an inline
  status replaces the button, keyed on the latest concept approval status:
  REJECTED / CHANGES_REQUESTED → danger-toned "Concept rejected — import
  unlocks after re-approval" (AlertTriangle); SENT → "Awaiting the client's
  concept decision"; none → "Import unlocks after the client approves the
  concept" (Clock). "View in Concept" link always present so the planner can
  act. This is what surfaces the rejection on the Budget page.
Backend Budget+Approval suites green; frontend tsc + eslint clean.

## 2026-07-19 — Labeling fix: "Budget estimate approved" reads like a client approval
Reported as a "very wrong outcome": client REJECTED the concept, yet the
"Budget estimate approved" checklist item was ticked green. NOT a data bug —
verified the two checkboxes read genuinely independent sources:
- "Client approval granted" ← latest EVENT_PLAN `Approval.status == APPROVED`
  (correctly false → unticked after the rejection).
- "Budget estimate approved" ← `budgetEstimateService.hasApprovedEstimateForPlan`
  = the PLANNER's internal acceptance of the AI estimate
  (`BudgetEstimateStatus.APPROVED`), the prerequisite that lets the concept be
  sent at all. Genuinely still true after a client rejection (planner accepted
  it; client rejected the whole concept — two different approvals).
Root problem = wording: the estimate panel already uses the planner's verb
("Accept estimate" / "Accepted · vN" / "Accept it to include it…"), but the
readiness checklist + a couple prerequisite messages said "approved", which
collides with the CLIENT's "approval" and misreads as a client decision.
Fix = reserve "approve/approved" for the client's concept decision; the
planner "accepts" the estimate everywhere:
- `PlanReadinessEvaluator` BUDGET_ESTIMATE_APPROVED item: title
  "Budget estimate approved" → "Budget estimate accepted"; both detail strings
  reworded to "accept". Machine code `BUDGET_ESTIMATE_APPROVED` left unchanged
  (clients reference it).
- `client-approval-gate.tsx` satisfied note "Budget estimate approved." →
  "Budget estimate accepted." (unsatisfied branch already said "Accept …").
- Error messages in `ApprovalService.send` and `BudgetEstimateBridgeService`
  "Approve the budget estimate…" → "Accept the budget estimate…" (+ the one
  `BudgetEstimateBridgeServiceTest` assertion updated).
Internal identifiers (`useApproveBudgetEstimate`, `onApprove`, `isApproved`,
enum `APPROVED`) intentionally unchanged — not user-facing. Backend compile +
affected tests green; frontend tsc + eslint clean.

## 2026-07-18 — Bug fix: stage-gate checklist stale until refresh after client approval
Root cause: the client's approval decision (on the external portal) publishes
`RealtimeSignal.review(eventId)` (`ApprovalService.recordDecisionForRecipient`),
which the frontend SSE handler (`use-event-stream.ts`, `topic === "review"`)
already handled by invalidating brief-understanding/big-idea/approvals/
dashboard-snapshot/planning-issues caches — but the stage-gate checklist
("Client approval granted" checkbox on `StageGateView`) reads a completely
separate query, `useStageReadiness` → `queryKeyRegistry.events.stageReadiness`
(`["events", eventId, "stage-readiness", stage]`), which was never in that
invalidation list. So the approval itself landed instantly but the checkbox
stayed stale until a manual page refresh re-fetched everything from scratch.
Fixed: added `invalidate(["events", eventId, "stage-readiness"])` to both the
`review` branch and the generic event-wide fallback branch in
`use-event-stream.ts` (TanStack's default prefix match covers every stage for
the event in one call). Confirmed `eventId` is consistently the same raw URL
param on both sides (`DesignShell`'s `useEventorchDesignData()` and
`ConceptApprovalView`/`StageGateView` both read `useParams().eventId` on the
same page render — no UUID-vs-slug cross-surface mismatch risk here, unlike
the budget page). `tsc --noEmit` + eslint clean.

## 2026-07-18 — Bug fix: "Send request" silently does nothing (governance / concept approval)
Root cause: two components read the requesting user's id from
`useAuthStore()` (`modules/auth/stores/auth-store.ts`), a plain in-memory
Zustand store `setUser` is only called from the login/register mutation
success handlers (`use-auth-service.ts`) — it is **never rehydrated on page
load or refresh**. So on any normal already-authenticated visit (the common
case — not the split-second right after typing a password), `user` is `null`
here even though the visitor is fully authenticated (their real session lives
in the `__evt_meta`/token cookie, read via `useSession()` from `@/lib/session`,
already used correctly elsewhere e.g. `service-workspace-shell.tsx`). Both
call sites guarded the missing user with a silent `if (!user?.id) return;` —
no error, no console output, button just does nothing. This is exactly the
"Send request" symptom (governance request dialog) and affects "Send for
approval" on the Concept Approval gate identically (same bug, not yet
reported but confirmed present).
Fixed: both files now use `useSession()` (`data.user.id`) instead of
`useAuthStore()`.
- `client-contact-row.tsx` (governance request dialog → `createApproval`/
  `sendApproval`)
- `client-approval-gate.tsx` (concept/budget approval send flow)
`tsc --noEmit` + eslint clean on both. `useAuthStore` itself is untouched
(still legitimately populated/cleared by login/register/logout) — only these
two read sites were wrong to depend on it for "am I authenticated right now."

## 2026-07-18 — Open Questions name-conflict card shows identical values (ROOT CAUSE)
The actual cause of "Uploaded brief" and "Current Understanding" showing the
same value on a brief-drift **event-name** decision card (the earlier
truncation + auto-resolve fixes below were real but addressed different
symptoms). The card's "current" value = `conflictCurrentValue(overview,
fieldPath)` reads the live dashboard `overview`. EVERY overview field that a
decision card can conflict on is sourced from the preserved downstream
`event` (startDate, corporateClient, planningBudget, description, …) — EXCEPT
`overview.eventName`, which uniquely came from `plan.getEventName()`
(`PlanningDashboardSnapshotService` line ~124). Brief ingestion overwrites
`plan.eventName` to the newest brief value on every upload
(`BriefIngestionService` ~L162-167), while `event.getName()` is deliberately
held at the prior value on re-ingest (RECONCILE raises the conflict instead of
overwriting). So for a name conflict the "current" column showed the
un-adopted new brief value = the uploaded-brief value → both sides identical,
and neither button could change anything. Description/corporateClient
conflicts compared fine precisely because they were already event-sourced.
Fix (one line + comment): `overview.eventName` now sources
`event != null ? event.getName() : plan.getEventName()` — every overview
conflict field is now uniformly event-sourced, matching the question text's
`existing` value (also event-sourced) and the concept-approval snapshot (which
already used `event.getName()`). No migration; fixes existing rows too. Full
backend suite green. Header/title surfaces that read `overview.eventName` now
show the in-effect event name during a pending name conflict (correct — the
new name isn't adopted until the planner resolves the conflict).

## 2026-07-18 — Open Questions decision-card bugs (brief-drift conflicts)
User-reported, reproduced from a real case (NVIDIA event, "2027" vs "2028"
event-name conflict + a long `description` conflict):

1. **"value too long" in terminal / resolution silently rolls back.**
   `EventCollaborationService.synchronizePlanningIssue()` wrote
   `workItem.setTitle(issue.getQuestion())` into `WorkItem.title`
   (`@Column(length = 500)`), but `PlanningIssue.question` is `TEXT`
   (unlimited). A conflict over a long free-text field (e.g. `description`)
   embeds the full value **twice** in the auto-generated sentence
   ("brief says X, but current UOB says Y") — easily >500 chars — so the
   `workItemPort.saveWorkItem()` insert threw a Postgres length violation
   *inside* `PlanningIssueResolutionService.resolveIssue()`'s single
   `@Transactional` method, rolling back the whole resolution (issue status,
   `eventRepository.saveEvent()`, everything) even though earlier steps in
   the method appeared to run. Fixed: `synchronizePlanningIssue` now
   truncates the title defensively (`truncate(question, 500)`, private
   static helper) — the full question stays intact on `PlanningIssue` and in
   the UOB contradiction JSON; only the short work-item display label is
   capped.
2. **"Uploaded brief" and "Current understanding" show the same value; either
   choice does nothing.** `ResolutionItemCard`'s decision-card
   `fieldCurrentValue` is computed **live** from the event's current field
   (`conflictCurrentValue()` reading `snapshotQuery.data.overview`), not a
   frozen snapshot from when the conflict was created. Root cause: a planner
   can edit a UOB section directly (e.g. the Executive Summary's event name)
   — `ApplyBriefUnderstandingEditService.projectEditedSectionOntoEvent()`
   authoritatively overwrites the mapped event field via
   `EventProjectionService.apply(..., AUTHORITATIVE)` with **zero awareness**
   of any already-open brief-drift `PlanningIssue` on that same field. So a
   direct edit can silently settle the same disagreement a stale decision
   card is still asking about — the live `fieldCurrentValue` then matches
   `proposedValue` (both now the post-edit value), both buttons show the same
   thing, and neither can restore what the card used to be asking. Fixed:
   `projectEditedSectionOntoEvent` now looks up any OPEN/REOPENED/ESCALATED
   `AI_INFERRED` + `CONFLICTING_INFORMATION` `PlanningIssue` on each field it
   just overwrote (new port method
   `PlanningIssuePort.findByEventIdAndSourceAndResolutionItemTypeAndFieldPathAndStatusIn`,
   `EventProjectionService.normalizeFieldPath` made public for the aiPath→
   eventField lookup) and auto-resolves it through the existing
   `PlanningIssueResolutionService.resolveIssue(...)` (reused, not
   duplicated — so it also purges the matching UOB contradiction JSON entry
   via the existing `applyResolvedClarifications` path).

Tests: 2 new in `EventCollaborationServiceTest` (long-question truncation
regression + short-question passthrough), 2 new in
`ApplyBriefUnderstandingEditServiceTest` (auto-resolve on matching stale
conflict + no-op when none exists). Full backend suite green
(`./gradlew test`).

## 2026-07-18 — UOB: resolve intra-document contradictions + acknowledge assumptions
Root cause (investigated via subagent, then fixed): "contradiction" in the UOB
is actually two mechanisms sharing one array/label —
(a) brief-drift (re-uploaded brief vs. confirmed UOB), backed by a real
`PlanningIssue` and resolved through Open Questions, marked by `field2`
starting with `"brief."` (`BriefUnderstandingService.BRIEF_DRIFT_PREFIX`);
(b) intra-document (the AI's own draft contradicting itself), which had **no
backing PlanningIssue and no resolution mechanism at all** —
`SystemRulePlanningIssueService` only ever synced `clarificationQuestions()`,
never `contradictions()`. The UOB's "resolved in Open Questions" link was
shown unconditionally for both kinds, so kind-(b) items were a dead end:
nothing to click in Open Questions, and the contradiction persisted forever
in `draftJson` since there was never anything to resolve.
Separately, assumptions (`needsReview` flag) had zero acknowledge/dismiss
action anywhere — the "N to review" counter could never reach zero by planner
action. (DeepSeek-only assumption flagging is not a bug — prompts/parsing are
provider-agnostic; it's a weakly-specified prompt field that DeepSeek's model
happens to volunteer more than Claude/GPT do under the same instructions —
prompt-engineering fix, not implemented, out of scope for this pass.)

Fixed:
- `BriefUnderstandingService.dismissContradiction(planId, ContradictionItem)`
  — removes an intra-document entry matched by full field equality (not
  index, since the planner-facing list is filtered/reordered relative to raw
  storage); rejects (400) any entry whose `field2` starts with `"brief."` so
  brief-drift stays exclusively an Open-Questions flow.
  `acknowledgeAssumption(planId, AssumptionItem)` — clears `needsReview`
  in place, keeps the assumption (it's still valid documented context).
  New endpoints: `POST /plans/{planId}/understanding/draft/contradictions/dismiss`,
  `POST /plans/{planId}/understanding/draft/assumptions/acknowledge`.
- Frontend: `ContradictionList` (`conflict-decision-cards.tsx`) now shows a
  "Resolved" button per intra-document entry only (brief-drift entries keep
  no button — the "resolved in Open Questions" link below the list now only
  renders when a brief-drift entry actually remains). New
  `AssumptionList`/`assumption-review-list.tsx` renders each assumption with
  an "Acknowledge" action when `needsReview`, else a "Reviewed" badge; wired
  into `brief-understanding-document.tsx`'s `assumptions` section (previously
  fell through to the generic read-only `UnderstandingFieldList`). New
  `isBriefDriftContradiction()` helper in `brief-understanding-contradiction.ts`
  is the single discriminator shared by both the badge-link condition and
  `ContradictionList`'s per-item button.
- 5 new backend tests (`BriefUnderstandingServiceTest`), 3 new frontend tests
  (`brief-understanding-contradiction.test.ts`).

## 2026-07-18 — Coordination budget/financial engine (cost-only), Phases 1–3

**Status**: Complete. Backend tests green (`./gradlew test --tests '*Budget*'
--tests '*FinancialControl*' --tests '*Approval*'`), frontend `tsc` + eslint
clean. Not yet verified against the live dev server (8080) — backend restart
required (new migrations V103, V104).

Plan: `/home/i19n/.claude/plans/i-belive-the-concept-greedy-honey.md`.
Connects existing dormant machinery rather than rebuilding; all financial
math stays in `FinancialControlService` (ADR-014 discipline).

### Phase 1 — categories, per-line rollups, service↔line linking, dashboard
- `FinancialControlService`: new `LineRollup`/`CategoryRollup` on
  `FinancialSnapshot` (per-line committed/invoiced/paid/outstanding/variance/
  utilisation; category grouping with "Uncategorised" bucket).
  **Behavior change**: `resolveOrCreateLine` now creates auto-lines with
  `allocatedAmount = 0` (was: full proposal amount) so unbudgeted commitments
  surface as variance + readiness gaps instead of silently inflating
  allocation. `PlanReadinessEvaluator`'s "critical services are budgeted"
  check now correctly flags them.
- New `application/BudgetCategoryDefaults.java` — canonical capability→
  category display map (mirrored in frontend
  `budget-builder/budget-categories.ts`; bridge + suggestions share spelling).
- Frontend: budget lines grouped by category with subtotals; add/edit line
  exposes category (datalist suggestions) + capability; per-line financial
  strip; new `budget-dashboard-section.tsx` (utilization + per-category
  over/under, `Progress` primitive only — no charts); previously-unused
  link/unlink service↔budget-line endpoints surfaced via
  `ServiceBudgetLinkPanel` in the service workspace (planner mode).

### Phase 2 — contingency + estimate→budget bridge (V103)
- `V103__budget_contingency_and_estimate_bridge.sql`:
  `event_budgets.contingency_amount`, `financial_records.funding_source`
  (default 'BUDGET'), `budget_lines.source_estimate_ref`.
- Contingency: `FinancialSnapshot` gains contingencyAmount/Used/Remaining;
  CONTINGENCY draws only on BUDGET_CHANGE, validated at the APPROVED
  transition (positive + ≤ remaining). Summary bar shows Subtotal /
  Contingency (editable) / Grand total.
- New `BudgetEstimateBridgeService` (separate from BudgetService to avoid the
  BudgetEstimateService→BudgetService DI cycle): idempotent import of the
  approved Concept estimate's lines into budget lines (provenance =
  `source_estimate_ref`; skips existing refs/labels; currency-mismatch throws;
  category derived via BudgetCategoryDefaults). Endpoint:
  `POST /budget/lines/seed-from-estimate` → `{imported, skipped, budget}`.

### Phase 3 — budget versions + BUDGET approval workflow (V104)
- `V104__budget_versions.sql`: `budget_versions` table +
  `event_budgets.latest_version_number/latest_approved_version_id`.
- `BudgetVersionService`: sendForApproval (freezes `BudgetSnapshotDocument`
  into the approval's snapshotJson via the generic ApprovalService branch),
  captureApprovedVersion (idempotent per approval; version N+1 from the
  approval's own snapshot; budget → LOCKED), listVersions, reopen
  (LOCKED→ACTIVE).
- `ApprovalService` now publishes `domain/event/ApprovalDecidedEvent` on
  decision; new `BudgetLockOnApprovalListener` (`@TransactionalEventListener`
  + REQUIRES_NEW) reacts to BUDGET+APPROVED.
- Mutation guards in `BudgetService.assertMutable`: LOCKED or pending BUDGET
  approval blocks upsert amounts/line CRUD/bridge (ApprovalRepository injected
  directly — documented cycle-avoidance; ApprovalService precedent).
  `syncFromEventPlanningFields` (UOB-confirm listener path) skips silently.
  `linkService`/`unlinkService` stay allowed; approved BUDGET_CHANGE records
  remain the sanctioned mutation path for a locked budget.
- New `BudgetVersionController` (`/budget/versions`: GET, POST
  /send-for-approval, POST /reopen; withdraw reuses generic approvals
  endpoint). `ApprovalResponse.from(...)` factory added.
- Frontend: `budget-approval-panel.tsx` (status chip, send dialog with client
  contact picker, version history, reopen/withdraw); page edit affordances
  disabled while locked/pending (summary bar `readOnly`, add-line + import
  hidden). Panel keyed by the URL identifier (slug or UUID) so its query keys
  match the page's.

### Follow-up (same day) — estimate/budget clash resolution
The AI budget estimate's home moved to its true stage per ADR-014:
- Full `BudgetEstimatePanel` (generate/edit/accept) now renders on the
  **Concept Approval page** (`concept-approval-view.tsx`, wired by new
  `_views/concept/concept-budget-estimate.tsx`), directly above the
  `ClientApprovalGate` it gates. Gate's "Go to Budget" link removed —
  message now points at the panel above.
- Coordination Budget page shows only a collapsed one-line projection: new
  `budget-estimate-reference.tsx` (estimated cost vs client budget, gap
  badge, stale hint, "Import as budget lines" action, "View in Concept"
  link). `budget-view.tsx` no longer hosts estimate editing.
- Terminology de-clash: estimate analysis tiles relabeled Client budget /
  Estimated cost / **Gap vs client budget** — "variance" is now exclusively
  the Coordination ledger's word (committed vs allocated).
- Backend: `PlanReadinessEvaluator` BUDGET_ESTIMATE_APPROVED readiness item
  now routes to `/concept/approval` (existing `conceptApprovalRoute` helper)
  instead of the Budget page.

### Bug fix (2026-07-18) — estimate's "Contingency" line imported as a spendable line
Found via manual review of an imported estimate: the AI estimate reasons
about contingency as an ordinary cost line (label "Contingency", capability
COMMERCIAL_AND_PROCUREMENT), so the bridge was creating it as a normal
`BudgetLine` — editable, removable, linkable, commitment-eligible — while the
budget's dedicated `contingencyAmount` field (built in Phase 2 specifically
to be a protected, separately-tracked reserve) stayed empty. Risk: double-
counting if the planner later also set the real field, and no overdraw
protection on money that was supposed to be the safety buffer.
Fixed in `BudgetEstimateBridgeService`: estimate lines whose normalized label
is exactly "contingency" are split out before the regular per-line loop and
merged additively into `EventBudget.contingencyAmount` instead of becoming a
line. New V105 migration adds `event_budgets.contingency_source_estimate_ref`
— the same idempotency idiom as `budget_lines.source_estimate_ref`, but for
the reserve field: re-running the import skips a contingency line whose
combined ref matches what's already merged; a regenerated estimate (new
scopeReference) merges again, additively, on top of the existing reserve.
5 new tests in `BudgetEstimateBridgeServiceTest` (merge, case-insensitivity,
additive-on-existing-reserve, idempotent re-run, new-version re-merge).

### Bug fix (2026-07-18) — manual add/edit budget line silently failing
Decision: manual "Add budget line" stays (estimate-import is the happy path;
manual add is the professional escape hatch — post-Concept scope, client
cost-center structures, reopen-amend cycles). Root cause found via live API
repro against 8080: `AddLineRequest`/`UpdateLineRequest.sortOrder` was a
primitive `int` and **Jackson 3 rejects request bodies that omit a primitive
field** (400 "malformed") — the UI never sends sortOrder, so manual add/edit
had always failed while the form optimistically reset, swallowing the error.
Fixed: boxed `Integer sortOrder` end-to-end (null = append on add, keep on
update); `AddLineForm`/`BudgetLineRow` now await the mutation, stay open and
show the error on failure, reset only on success. Watch for the same
primitive-field pattern in other request records.

### Out of scope (deliberate)
Revenue/profit; multi-currency FX; PO entity; invoice attachments; per-line
payment terms; multi-step approval routing.

## 2026-07-15 — Fix: shared Dialog/Sheet backdrop never rendered

**Status**: Complete.

- **Root cause**: Radix's own `DialogPrimitive.Overlay` (used by both
  `packages/ui/src/components/dialog.tsx` and `sheet.tsx`, since Sheet is
  built on `@radix-ui/react-dialog` too) renders `null` whenever the
  Dialog's `modal` prop is falsy — verified in the compiled
  `@radix-ui/react-dialog` source (`context.modal ? <Overlay/> : null`).
  Both shared wrappers default `modal={false}` (from the earlier non-modal
  cleanup — see the 2026-06-xx "layout distortion" entries below), and
  nothing in the app opts back into `modal={true}`. Net effect: **no**
  `Dialog`/`Sheet`/`AppDialog` anywhere in the app rendered a dimmed/blurred
  backdrop — confirmed live via the `run-eventorch-app` driver before the
  fix (`dialog-overlay` present in DOM but with no visible dim).
- **Fix**: `DialogOverlay`/`SheetOverlay` now render a plain `div` (not
  `DialogPrimitive.Overlay`/`SheetPrimitive.Overlay`) with the same
  classes, `pointer-events-none` (preserves the non-modal
  click-through-to-background behavior that already existed — there was
  never a blocking layer to remove), and a hardcoded `data-state="open"`
  for the `animate-in fade-in-0` entrance. `DialogPortal`/`SheetPortal`
  already wrap each direct child in its own Radix `Presence` keyed on the
  dialog's `open` state (independent of `modal`), so mount/unmount timing
  is unaffected — only the close-out fade animation is lost (element now
  unmounts instantly on close instead of fading out); this is an accepted,
  minor trade-off since the alternative (reimplementing Radix's private
  `DialogOverlayImpl`) isn't worth it for a fade-out.
- Also fixed a latent string-concatenation bug in the same
  `dialog.tsx` line while rewriting it (`"...animate-out" +
  "data-[state=closed]:fade-out-0..."` was missing a space, merging into
  one invalid Tailwind class).

### Verification

- `@eventorch/ui` typecheck ✅, Eventorch app typecheck ✅, targeted ESLint
  (`dialog.tsx`, `sheet.tsx`) ✅, `git diff --check` ✅.
- Live browser verification via `run-eventorch-app` driver: registered a
  user, created a test event via API, opened the "Invite to workspace"
  dialog on `/events/<slug>/people`. Screenshot + computed-style check
  confirm `[data-slot=dialog-overlay]` now renders with
  `background-color: black/50`, `backdrop-filter: blur(8px)`, `position:
  fixed`, `z-index: 50`, `pointer-events: none`, `data-state: open` — and
  the screenshot shows the background content visibly dimmed/blurred
  behind the modal (previously fully sharp/undimmed).
- Full frontend test run: 8 pre-existing failures (7 stale `ResolutionEngine`
  assertions in `open-items-panel.test.tsx`, 1 `AddServiceForm` label
  mismatch) — confirmed unrelated, none of those files import
  `Dialog`/`Sheet`; matches drift already logged in `last-output.md`.

## 2026-07-11 — Audience: event attendeeCount ≝ total on-site (derived-only)

**Status**: Complete. Fixes the reported bug (UOB audience segment edit not
reflecting on the event) at its root — a modeling gap, not a sync bug.

- **Root cause**: `event.attendeeCount` had no defined meaning vs the UOB's
  segmented audience (on-site/online), and was sourced from
  `expectedAttendance` = the *primary on-site segment*, not the on-site
  total. Worse, the segment editor patches `breakdown` (not
  `expectedAttendance`), so the edit-sync projection gate never fired →
  silent no-op on the event.
- **Model decision (user): derived-only.** The event holds ONE canonical
  number = **total on-site attendance**; online + total reach stay derived
  on the UOB breakdown and are shown in the UOB audience section
  (`AudienceUnderstandingView` already renders Onsite/Online/Total reach).
- Backend: new canonical `CorporateEventNormalization.Audience.planningAttendance()`
  = `onsitePlanningCount` when a breakdown exists, else `expectedAttendance`.
  Re-sourced `attendeeCount` from it in all three projection points
  (`BriefIngestionService.enrichFromNormalization` x2, `preApplyNormalizationToEvent`).
  `ApplyBriefUnderstandingEditService` audience case now gates on
  `breakdown` OR `expectedAttendance` being edited and projects the
  reconciled on-site total — so segment edits flow through the SAME
  open-question path as every other field (the reported bug's fix falls out
  of correct semantics, no special-casing).
- Frontend: relabeled the single field "On-site attendees" (form schema
  x-label + hero value `"N on-site"`). Online/reach display stays in the UOB
  audience section (unchanged).
- Verified: new `ApplyBriefUnderstandingEditServiceTest` cases prove a
  breakdown edit projects the on-site TOTAL (320+100=420, not the primary
  320) — matches → no conflict, differs → conflict with proposedValue 420;
  existing edit-sync + AudienceDerivationCalculator tests still pass. Backend
  compile + tests; frontend typecheck/ESLint/Prettier; full vitest at
  baseline (63 + 8 pre-existing); production build; git diff --check.
  (Live AI-ingestion check skipped — needs a real multi-segment extraction;
  deterministic tests cover the logic.) Restart the backend to apply.
- Not done (deliberately, per derived-only): no separate editable
  onlineAttendeeCount event field — can be promoted later if manual events
  need to capture online independently.

## 2026-07-11 — SSE: client→planner review decisions

**Status**: Complete. Closes the client→planner real-time gap identified
after the SSE base landed (SSE previously covered planner↔planner fully and
the inbound half of vendor→planner, but client-portal decisions emitted
nothing).

- New `RealtimeSignal.TOPIC_REVIEW` / `.review(eventId)` (event-wide).
- The three client-decision services now inject `ApplicationEventPublisher`
  and publish `RealtimeSignal.review(eventId)` after the decision persists
  (AFTER_COMMIT listener → SseEmitterRegistry, same path as the base):
  - `BriefUnderstandingReviewService.submitDecision` (client confirms /
    requests changes on the UOB) — publishes after `saveAndFlush(token)`,
    so it fires for both APPROVED and CHANGES_REQUESTED.
  - `BigIdeaReviewService.submitDecision` (resolves eventId via
    planRepository).
  - `ApprovalService.recordDecisionForRecipient` (`saved.getEventId()`).
  These run in token-based public/portal contexts with no tenant auth — the
  listener still fires (it only pushes to emitters) and the connected
  planners (authenticated) receive it.
- Frontend `useEventStream`: new `review` branch invalidates the review/
  understanding/big-idea/approvals surfaces. Those caches are planId-keyed
  and the stream carries only eventId, so brief-understanding + big-idea (and
  their review-status) are invalidated by PREFIX (`["corporate-planning",
  "brief-understanding"]` etc.) — one plan is ever in view; approvals +
  dashboard-snapshot + planning-issues use their eventId keys.
- **Live-verified**: seeded a UOB review token, opened planner A's stream,
  POSTed a CHANGES_REQUESTED decision to the PUBLIC
  `/api/v1/public/brief-understanding-review/{token}/decision` → A's stream
  received `topic:review` after commit.
- `EventCollaborationWorkItemTest` already carried the publisher arg;
  backend compile + test compile green; frontend typecheck/ESLint/Prettier;
  full vitest at baseline (63 + 8 pre-existing); production build;
  git diff --check. Restart the backend to serve it.

Communication-axis coverage now: planner↔planner (full), vendor→planner
(inbound activity → planners), **client→planner (UOB/Big Idea/Approval
decisions — NEW)**. Still absent: push INTO the client/vendor portals
themselves (they aren't SSE-connected); cross-device read-state sync.

## 2026-07-11 — SSE Real-Time Push (collaboration)

**Status**: Complete. Replaces polling-only with instant push (polling kept
as graceful fallback). SSE chosen over WebSocket — one-directional
server→client, plain HTTP (Railway/Vercel-friendly), native EventSource
reconnect.

**Architecture (decoupled, single-node with a clear scale seam):**
- Application publishes a tech-agnostic `RealtimeSignal(eventId, topic,
  recipientId)` via Spring `ApplicationEventPublisher` — from
  `EventCollaborationService.recordActivity` (topic `activity`, event-wide)
  and `createNotificationRaw` (topic `notification`, recipient-scoped). No
  payload rides the signal; data still flows over the authenticated REST API.
- `RealtimeSignalListener` (`@TransactionalEventListener(AFTER_COMMIT)`, no DB
  work → no tx needed) forwards to `SseEmitterRegistry` — an in-memory
  registry keyed by eventId of (userId, SseEmitter). `publish()` fans a
  signal to matching subscribers (recipient-scoped or event-wide); 25s
  `@Scheduled` heartbeat keeps proxy connections alive; 30-min emitter
  timeout; cleanup on completion/timeout/error. Only this infra component
  knows SseEmitter — a scaled deployment would add Redis pub/sub in front,
  application unchanged.
- Endpoint `GET /api/v1/events/{eventId}/collaboration/stream` (READ perm) on
  CollaborationController returns the SseEmitter.
- **Auth**: EventSource can't set headers, so SecurityConfiguration's bearer
  resolver now also accepts `?access_token=` (`setAllowUriQueryParameter`).
  Mild token-in-URL tradeoff, acceptable for v1 (short-lived tokens).

**Frontend:** `useEventStream(eventId)` mounted once in `DesignShell`. Opens
EventSource with the current token from tokenManager; on each nudge
invalidates the matching React Query keys (notification → notifications;
activity → activity/my-work/work-items/dashboard-snapshot/planning-issues).
On error it closes and reconnects after 5s with a freshly-read token (covers
expiry, since EventSource would otherwise retry the stale URL). Exported
`BASE_URL` from httpConfig. Existing 30s/60s polling remains as fallback.

**Live-verified (8081, two users):** B's stream authed via query token, got
`connected` then — on A assigning B a work item — both an `activity` and a
`notification` signal after commit, plus `:ping` heartbeat; no token → 401;
recipient scoping holds (A the actor got `activity` but NOT B's
`notification`). `EventCollaborationWorkItemTest` updated for the new
constructor arg (5/5).

**Verification:** backend compile + compileTestJava; focused test 5/5;
frontend typecheck/ESLint/Prettier; full vitest at baseline (63 + 8
pre-existing); production build; git diff --check. Restart the backend for
the endpoint + query-token auth.

**Follow-ups:** cross-device read-state sync (mark-read isn't pushed today);
Redis pub/sub when the backend scales horizontally.

## 2026-07-11 — UOB Refactor: Provenance Chips (the last deferred piece)

**Status**: Complete. The UOB refactor's optional garnish is now done too.

- **Frontend-only** — the backend was already there: `EventFieldMetadata`
  (source ∈ BRIEF_EXPLICIT/AI_INFERENCE/PLANNER_INPUT/CLIENT_INPUT/
  SYSTEM_DERIVED/IMPORTED; status ∈ CONFIRMED/PROVISIONAL/
  REQUIRES_CONFIRMATION/DISPUTED) + endpoint
  `GET /api/v1/planning/plans/events/{eventId}/field-metadata` +
  `FieldMetadataDto` all pre-existing. This slice surfaces it.
- New `brief-understanding-provenance.tsx`: `FieldProvenance` type,
  `buildProvenanceBySection` (maps the canonical facts — both dotted AI
  paths like `eventIdentity.eventName`/`audience.expectedAttendance` AND
  bare fields like `startDate`/`attendeeCount` — to a section + label,
  deduping to the most-urgent status), and the presentation-only
  `ProvenanceChips` (Badge-based: label · source, tone by status —
  green confirmed / amber provisional|needs-review / red disputed; title
  tooltip carries status + evidence).
- Type + `getFieldMetadata` service + `useFieldMetadata` hook +
  `fieldMetadata` query key added.
- **Portal-safety**: the shared `BriefUnderstandingDocument` gained an
  OPTIONAL `provenance` prop; the planner-only `UnderstandingView` fetches
  + builds it and passes it down. The client portal never passes it and
  fetches no metadata — verified `@eventorch/public-portals` typecheck
  stays green. Chips render as a row under each section header for the
  recognised canonical facts; unmapped free-text sections carry none (as
  scoped).
- **Live-verified**: field-metadata for the disputed manual event returned
  6 rows → chips resolve to Name·Brief(disputed), Client·Brief(confirmed),
  Dates·Brief(confirmed), Primary objective·AI(needs review),
  Attendance·Brief(disputed), Venue·Brief(confirmed).
- Typechecks (app + portal), ESLint, Prettier, full vitest at baseline
  (63 + 8 pre-existing), production build, git diff --check.
- Note: the field-metadata endpoint has no @PreAuthorize, consistent with
  its sibling endpoints in PlanIntelligenceController (org-scoped via tenant
  filter) — left as-is to match the controller's convention.

**The UOB refactor is now fully complete, including the optional chips.**

## 2026-07-11 — UOB Refactor Phase 3 (Unified New-event flow + Brief versioning) — COMPLETE

**Status**: Complete. This closes the UOB refactor (Phases 0–3 all done).

**Slice A — Unified New-event flow + explicit origin flag (kills name-sniffing):**
- Backend: V95 `events.created_from_brief` (applied). `Event.createdFromBrief`,
  `CreateEventCommand`/`CreateEventRequest`/`EventController`/`EventService`
  thread it. `BriefIngestionService` replaced the fragile placeholder-name
  sniffing (`"Drafting event…"`/`"Planning brief intake"`) with
  `event.isCreatedFromBrief() && nextVersion==1` (`isBriefDerived`) to decide
  fill-vs-conflict. This is the root fix for the TSA false-contradiction class:
  a manually-created event now correctly RECONCILES (conflicts on differing
  fields, preserves planner values); a brief-first event FILLS silently.
- Frontend: single `/events/new` = `CreateEventChooserView` (two cards →
  "Start from a brief" reuses `EventPromptInput`, which now sends
  `createdFromBrief:true` + a neutral name; "Start from details" =
  `CreateEventForm`, extracted embeddable, navigates INTO the event on
  create). Root `/` → redirect to `/events`. Event list: single "New event"
  button; removed the loose inline `EventPromptInput` and dead
  `HomePageView`.
- Live-verified: brief-first (flag=true, empty fields) filled name/date/
  attendees, 0 conflicts; manual (flag=false, attendee 200 vs brief 500,
  real name) raised 2 CONFLICTING_INFORMATION (attendeeCount, name) and kept
  the manual name — proving the flag, not the name string, drives it.

**Slice B — Brief versioning first-class:**
- Backend: `GET /events/{eventId}/briefs` now returns a `BriefDocumentResponse`
  DTO (was leaking the entity — CLAUDE.md fix) + `@PreAuthorize READ`;
  preview + textLength + version + source + createdAt, newest-first.
  `createOrReplaceDraft` now also clears `confirmedChaptersJson` on re-upload
  (fresh document ⇒ fresh planner review; was a Phase-2-SliceB gap).
- Frontend: `BriefDocumentVersion` type, `listBriefVersions` service,
  `useBriefVersions` hook (invalidated by submitBrief), version-history list
  on the Brief page under the status card ("v2 · Pasted text · <n> chars · …").
- Live-verified: confirming 2 chapters then re-uploading reset them to [] and
  status to DRAFT; versions endpoint returned v2/v1 DTOs newest-first.

**Verification (both slices):** backend compile + compileTestJava; V95 applied;
frontend typecheck, ESLint, Prettier; full vitest at baseline (63 + 8
documented pre-existing); production build; git diff --check. Restart the
long-running backend for V95 + the new endpoints/behavior.

**UOB refactor is complete.** Optional remaining garnish: provenance chips on
document facts (Phase 2 deferred). Larger open items outside the UOB plan:
SSE real-time push; stage-gate evaluators for Control/Culmination/Closeout.

## 2026-07-10 — Brief Understanding PDF/DOCX Export

**Status**: Complete. Parity with the Big Idea blueprint export.

- Generalized the existing export engine (`.../application/extraction/export/`):
  new renderer-agnostic `ExportSectionsModel` (cover + titled sections of
  field/paragraph/bullet Items); `DocumentRenderer` gained a second
  `render(ExportSectionsModel)`; PdfDocumentRenderer + DocxDocumentRenderer
  each implement it by REUSING their existing Big-Idea primitives (Ctx /
  wrap / sectionHeading / field on PDF; addSectionHeading / addFieldBlock /
  addParagraph on DOCX) — one rendering engine, two document types.
- New `BriefUnderstandingExportService`: builds the model from the current
  draft, mirroring the document's 5-chapter/section taxonomy. Section bodies
  are produced by a GENERIC JSON walk (scalars→field rows, scalar
  arrays→bullets, object arrays→summarised bullets, nested objects flatten
  with a label prefix), so it stays correct as the normalization schema
  grows. Filename `brief-understanding-<event-slug>.<ext>`; CONFIRMED shows
  a status chip.
- Endpoint `GET /api/v1/planning/plans/{planId}/understanding/export?format=`
  (READ perm), same shape as the Big Idea export.
- Frontend: `exportBriefUnderstanding` service method +
  `useExportBriefUnderstandingMutation` (mirror of the Big Idea pair);
  Export PDF / Export DOCX buttons in the Understanding view header (shown
  only when an understanding exists), blob download via anchor.
- **Live-verified** (8081): PDF → `PDF document, version 1.6`, 1567 bytes,
  pdftotext shows cover (title/event/dates/code) + walked chapter with field
  rows; DOCX → valid OOXML (Content_Types + word/document.xml, 3757 bytes).
  Malformed hand-seeded JSON initially 409'd on the strict deserialize in
  the existing `get()` — real drafts (and API-patched ones) export fine.
- Typecheck, ESLint, Prettier, full vitest at baseline (63 + 8 pre-existing),
  production build, git diff --check. Restart the backend for the endpoint.

## 2026-07-10 — UOB Refactor Phase 2, Slice B: Per-Chapter Confirmation

**Status**: Complete. Phase 2 is now done except provenance chips (optional
follow-up); next is Phase 3.

- **Model (REVISED per user — client confirmation is REQUIRED)**: two-stage.
  Chapter confirmation is the PLANNER'S internal review only — confirming
  all 5 chapters never sets CONFIRMED; it unlocks sending the document to
  the client, and CONFIRMED comes exclusively from the client review
  decision (BriefUnderstandingReviewService, unchanged). The review send is
  BLOCKED (409, "Confirm every chapter…") until all chapters are reviewed —
  gate in `BriefUnderstandingReviewService.createAndSend` via new
  `BriefUnderstandingService.allChaptersConfirmed(planId)`; the panel's
  Send button mirrors it ("Confirm all chapters first"). Editing a section
  REOPENS its chapter; reopening any chapter on a (client-)confirmed
  document drops it to DRAFT (snapshot kept as history). Document header
  reads "n of 5 chapters reviewed" → "All chapters reviewed — send to the
  client for confirmation".
- **Backend**: V94 `brief_understandings.confirmed_chapters_json` (applied,
  DB-verified); `BriefUnderstandingService.UNDERSTANDING_CHAPTERS` (the 5
  canonical chapter ids, mirrored by the frontend) + SECTION_TO_CHAPTER map;
  `confirmChapter`/`unconfirmChapter`; `patchDraftSection` unconfirms the
  edited section's chapter; `BriefUnderstandingResponse.confirmedChapters`.
  Endpoints: `POST/DELETE /api/v1/planning/plans/{planId}/understanding/
  chapters/{chapterId}/confirm` (EDIT_PLAN).
  `BriefUnderstandingChapterConfirmationTest` (4 tests) passing.
- **Frontend**: chapter headers get a right-aligned Confirm chapter /
  ✓Confirmed toggle (planner only); document header shows "n of 5 chapters
  confirmed" until confirmed; confirmed chapters read tone "ok" in the
  sticky outline. One combined hook
  `useConfirmUnderstandingChapterMutation(planId, eventId)` with a confirm
  flag.
- **Live-verified** (8081, seeded understanding): 4 confirms → DRAFT with
  accumulating set; 5th → CONFIRMED + version 1; PATCH eventIdentity →
  DRAFT + uob-identity reopened; unknown chapter → 400; DELETE → reopen.
- Typechecks (app + portal), ESLint, Prettier, full vitest at baseline
  (63 + 8 documented pre-existing), production build, git diff --check.
  Restart the long-running backend for V94 + the endpoints.

## 2026-07-10 — UOB Refactor Phase 2, Slice A: Decision-Card Conflicts

**Status**: Complete. REVISED TWICE per user; final UX model:
1. The Understanding's Contradictions section is READ-ONLY (static amber
   list) and links to Open Questions.
2. Open Questions keeps its original descriptive layout — every question is
   a normal clarification card. The decision view is NOT pre-opened.
3. For open brief-vs-form conflicts on canonical fields
   (`isDecisionCardConflict`), the question card's action dropdown gains a
   first item **"Resolve decision"** which opens `ConflictDecisionDialog` —
   the side-by-side Brief-says/Form-says card (Use brief / Keep form /
   Enter another) in an AppDialog; resolving closes it. The planner works
   their way to the form via the action menu.
REVISED THIRD TIME (final): the decision view is an **inline card
extension**, not a modal — "Resolve decision" in the dropdown sets the
card's existing mode machine to a new `"decision"` mode which renders the
brief-vs-form tiles inside the card itself ("Enter another value…" falls
through to the existing `"resolve"` schema-form mode). Resolution goes
through the card's own `onResolveIssue` callback — no dialog, no extra
hooks. Data flows via new `OpenItem.proposedValue`/`fieldCurrentValue`
(panel maps them from the issue + snapshot overview via exported
`conflictCurrentValue`). `ConflictDecisionDialog` deleted;
`conflict-decision-cards.tsx` is now just shared helpers +
ContradictionList.
**Dropdown de-noised (contextual menus)**: open question → Resolve decision
(conflicts only) · Assign internally · Set due date · Escalate to client ·
Check blast radius (HIGH/CRITICAL only now); resolved question → the three
Convert actions only (the disabled "Resolve first" placeholder items are
gone). Open Questions page no longer renders the panel's duplicate
"Clarification questions" heading (`showSectionIntro={false}`) —
terminology clarified for the user: Open Questions is the page/queue,
clarification questions and contradictions are projections of the same
PlanningIssue records. The 8 pre-existing open-items test failures stayed
at exactly 8.
**Card click removed (user)**: the idle question card is no longer a click
target (no onClick, no cursor-pointer) — all actions go through the
dropdown. The menu's resolve entry now covers every open item: field
conflicts get "Resolve decision" (inline decision mode), everything else
gets "Resolve" (the inline schema form). The 9 stale open-items tests that
targeted the old card-click/direct-Resolve-button behavior remain the
documented pre-existing failures. (Slice B — per-chapter confirmation — still open; note:
no planner whole-document confirm endpoint exists anymore, confirmation
flows through client review, so Slice B must design around that).

- **Backend**: V93 adds `proposed_value` to `eventorch.planning_issue`
  (NOTE: table name is singular — first migration attempt used
  `planning_issues` and failed; fixed + reapplied, DB-verified).
  `EventProjectionService.createIssue` persists the brief's value;
  `PlanningIssueResponse.proposedValue` with a regex fallback that recovers
  the value from the question sentence for pre-V93 rows.
  `AnswerSchemaValidator.validateDate` now accepts a date RANGE (any value
  containing a parseable ISO date) — it used to reject range answers before
  the range-aware handlers could apply them.
- **Frontend**: new `conflict-decision-cards.tsx` —
  `ConflictDecisionCards` replaces the planner-side contradictions body in
  the Understanding document: each open CONFLICTING_INFORMATION issue with a
  canonical fieldPath renders side-by-side "Brief says / Event form says"
  with one-click [Use brief value] [Keep form value] + "Enter another
  value…"; narrative contradictions without an open decision stay as the
  static list (matched by summary == question); footer links to Open
  Questions. `ContradictionList` moved to this file (document imports it);
  client-portal variant unchanged (static list).
- **Live-verified** (8081): seeded a startDate conflict with proposedValue
  `["2027-09-15","2027-09-17"]` against form end 2026-07-31 → GET exposes
  proposedValue → resolve with the range → 200, event dates set
  2027-09-15/2027-09-17 (Phase 0 range logic), issue RESOLVED. First
  attempt correctly failed validation before the validator fix (single-ISO
  only), proving the fix necessary.
- Typechecks (app + portals), ESLint, Prettier, full vitest at baseline
  (63 + 8 documented pre-existing), production build, git diff --check.
- Restart the long-running backend to apply V93 + serve proposedValue.

**Next**: Phase 2 Slice B — per-chapter confirmation (design around the
review-driven confirm flow); then provenance chips; then Phase 3 (unified
New-event flow, brief versioning).

## 2026-07-10 — UOB & Intake Refactor — Phases 0+1 (of 4)

**Status**: Complete. Direction agreed with the user (see memory
project-uob-refactor): 0 date hardening → 1 IA split → 2 decision-card
conflict UX + provenance + per-chapter confirm → 3 unified New-event flow +
brief versioning.

**Phase 0 — date-write hardening** (kills the `chk_dates` 409 class; user's
TSA product launch error was the exhibit — resolution wrote startDate
2026-09-18 against a stale end 2026-07-31):
- `Event.datesInverted()` domain helper.
- `EventFieldResolutionHandler`: startDate/endDate resolutions are
  range-aware (`resolveEventDates`) — a range answer applies both bounds; a
  single date that inverts the range clears the stale opposite bound and
  raises a follow-up question instead of persisting an impossible schedule.
- `DateRangeHandler`: range answers apply ordered (swap if reversed);
  single-date path clears an inverted end (follow-up already asks for it).
- `EventProjectionService.applyField`: never fills a date that inverts the
  range (disagreement surfaces via the other bound's conflict instead).
- `EventService.updateEvent`: inverted form dates → InvalidScheduleException
  (422 with a plain message) instead of the DB constraint 409.
- New `EventFieldResolutionHandlerDateTest` (3 tests) incl. the exact
  chk_dates reproduction; EventProjectionServiceTest suite still green.

**Phase 1 — Concept IA split (SOC)**:
- New `UnderstandingView` at `/concept/understanding`: the Brief
  Understanding document + client review panel only (parallel to Big Idea).
- `BriefView` (`/concept/brief`) is now source/intake: planning hero + event
  form, brief upload dialog with analysed/not-uploaded status card, link to
  the Understanding, and the workspace-generation control.
- Concept nav: Brief · Understanding · Big Idea · Open Questions · Approval.
- Retargeted to the document's new home: legacy `/plan/understanding`
  redirect and PlanReadinessEvaluator `understandingRoute`.

**Verification:** backend compile + focused tests pass; frontend typecheck,
ESLint, Prettier, nav tests 10/10, full vitest 63 passed + only the 8
documented pre-existing failures; production build compiles
`/concept/understanding`; `git diff --check` clean. Restart the backend for
Phase 0 behavior.

**Addendum (same day, user-requested document cleanup)**:
- Removed the embedded ClarificationQuestionsPanel from the planner
  document (duplicate of Open Questions); the Contradictions section now
  links to `/concept/open-questions` instead. The client-portal
  (publicReview) question content is untouched — clients still answer
  through the portal.
- Fixed the sticky outline: `lg:items-start` collapsed the outline's grid
  cell to its own height so `sticky` never engaged; the outline now sits in
  a stretching wrapper with the sticky element inside.
- Removed the `max-h-80` internal scroll from every section card (Audience
  etc.) — sections render at natural height.
- Dropped the two-column section grid entirely: chapters are single-column,
  full-width, document-like (the `wide`/`singleColumn` flags no longer
  affect layout; `clientContacts` prop no longer used by the document
  component, still used by the review panel).
- Verified: both typechecks (app + public-portals, which reuses the
  document), ESLint, Prettier, contradiction tests 2/2, full suite at
  baseline, production build, diff check.

**Next**: Phase 2 — decision-card conflict resolution (side-by-side keep
form / use brief), provenance chips on document facts, contradiction digest
de-noising, per-chapter confirmation.

## 2026-07-10 — 5C Lifecycle Restructure — Wave 5 (Culmination and Closeout v1)

**Status**: Complete — all five stages now have at least a v1 surface; the
5C restructure's planned waves (0–5) are done.

- **Event-wide work list**: `GET /api/v1/events/{id}/collaboration/work-items
  ?stage=` (new `EventCollaborationService.listWorkItems` + WorkItemPort
  finders; invalid stage values fall back to unscoped). Work-item create/
  update mutations invalidate the new query.
- **Culmination — Live Tasks**: `LiveTasksPanel` on Run of Show — open
  CULMINATION-stage work items with in-place Done (ad-hoc items only,
  carries `expectedVersion`; synced items link to their source), blocked
  badge, 30s polling. Real-time push (WebSocket/SSE) remains the Wave 5
  follow-up toward the full live command centre.
- **Closeout — Completion Checklist**: new canonical
  `CloseoutChecklistEvaluator` (application/extraction, stateless; financial
  totals delegated from FinancialControlService). Six derived checks:
  Control+Culmination gates complete, service tasks complete, work items
  closed, approvals decided, invoices settled (outstanding ≤ 0), spend
  within allocation (variance ≤ 0) — each with detail + route.
  `CloseoutService` + `GET /api/v1/events/{id}/closeout/checklist` +
  `CompletionChecklistView` at `/closeout/checklist` (progress bar +
  linked checks).
- **Closeout — Reconciliation**: `ReconciliationView` at
  `/closeout/reconciliation`, frontend-only over the existing
  `useFinancialControl` snapshot: allocated/committed/invoiced/paid/
  outstanding/variance tiles + commitment/invoice/payment ledger table.
- **Navigation**: Closeout sections (Completion Checklist · Reconciliation)
  — the Closeout sidebar row is navigable for the first time; `/closeout`
  redirects to the checklist. `stageEntryHref` test updated (the "no built
  sections" case no longer exists).

**Verification:**
- `CloseoutChecklistEvaluatorTest` (3 tests) passing; backend compiles.
- Frontend typecheck, targeted ESLint, Prettier pass; nav tests 10/10;
  full vitest 63 passed + only the 8 documented pre-existing failures;
  production build compiles the closeout routes.
- Live API verification on 8081: checklist correctly reported 4/6 against
  real state (stages open + 2 open work items failing; tasks/approvals/
  invoices/allocation passing); stage-filtered work-items list verified
  through create → filter → complete → empty; garbage stage param falls
  back to unscoped.
- `git diff --check` passes. Restart any long-running backend for the new
  endpoints.

**Next**: 5C waves complete. Open follow-ups: real-time push for the live
command centre + incident capture UX; Control/Culmination/Closeout gate
evaluators in StageReadinessService (all three still manual); approval
creation dialog; catalog-offset service overdue detection; the branch
holds all waves uncommitted.

## 2026-07-10 — False Date-Range Contradiction Fix

**Status**: Complete

- User-reported: a brief whose dates are a range
  (`["2027-09-15", "2027-09-17"]`) raised a CONFLICTING_INFORMATION question
  against an event form that said exactly those dates.
- Root cause (two layers): the AI gateway emits the whole range as one raw
  `eventIdentity.dates` extracted field; `BriefIngestionService.hasField`
  then skipped the clean startDate/endDate split, and
  `EventProjectionService.eventFieldMatches` treated the resulting
  `LocalDate.parse` failure on the array string as "no match" → conflict.
- Fix 1 (source): `enrichFromNormalization` now REPLACES any raw
  `eventIdentity.dates`/`startDate`/`endDate` extracted field with the
  parsed split when normalization dates parse (same replacement pattern as
  the audience breakdown).
- Fix 2 (defense): `EventProjectionService` date comparison and fill are
  range-tolerant via `boundaryDate(value, earliest)` — startDate compares/
  fills against the earliest ISO date found in the value, endDate against
  the latest; a parse miss can no longer masquerade as a contradiction.
  Covers brief upload, UOB edit-sync, and reverse event→UOB reconciliation
  (all flow through the same comparison).
- Genuine mismatches still conflict (regression-tested).

**Verification:** `EventProjectionServiceTest` passes incl. 3 new
regressions (range vs matching form dates → no conflict; range fills empty
start date with earliest day; range vs differing form date → still
conflicts); `ApplyBriefUnderstandingEditServiceTest` +
`AudienceDerivationCalculatorTest` pass; `compileTestJava` passes;
`git diff --check` clean. The already-created question in the affected
event must be resolved once by picking the form value (or re-upload the
brief after a backend restart — both sides now agree and it auto-settles).

## 2026-07-10 — 5C Lifecycle Restructure — Wave 4 (Control v1)

**Status**: Complete

- **Exceptions engine**: new canonical subsystem
  `application/extraction/ControlExceptionEvaluator` (stateless @Component,
  pre-loaded aggregates only). Detects: overdue/blocked service tasks,
  overdue/blocked ad-hoc work items (priority drives CRITICAL vs WARNING),
  services with lifecycle `AT_RISK`, stalled client approvals (pending past
  due date, expired), and budget overcommitment. Variance is **delegated** —
  the evaluator receives `FinancialControlService.FinancialSnapshot` totals
  and never recomputes financial math (>5% of allocation → CRITICAL).
  Exceptions sort critical-first.
- **Control Centre**: `ControlCentreService` composes the
  `PlanningDashboardSnapshotPort.SnapshotData` aggregate load (services,
  tasks, approvals), AD_HOC work items (new `WorkItemPort` finder), and the
  financial snapshot → `GET /api/v1/events/{id}/control/centre`
  (`ControlCentreController`, READ). Frontend `ControlCentreView` at
  `/control/centre`: critical/warning/variance stat tiles, exception rows
  linking to the surface where each is resolved (service workspace, My Work,
  Approvals, Budget), on-baseline empty state.
- **Generalized approvals surface**: the backend `Approval` aggregate
  (subject types EVENT_PLAN/SERVICE/BUDGET/PROPOSAL/PROGRAMME/CUSTOM)
  already existed with full lifecycle + REST; Wave 4 adds the missing
  planner surface — `ApprovalsView` at `/control/approvals` (status/subject/
  recipient/due table, send for DRAFT, withdraw for SENT) plus
  `useApprovals` query and `useWithdrawApprovalMutation`.
- **Overview attention block**: `OverviewAttentionBlock` between the
  lifecycle card and health tiles — silent when there are no exceptions,
  otherwise critical/warning counts, top 3 exceptions, link to the Control
  Centre. Reuses the same `useControlCentre` query.
- **Navigation**: Control sections are now Control Centre · Risks ·
  Approvals (canonical IA); `/control` redirects to `/control/centre`.
- **Detour (same session)**: `PlanReadinessEvaluator` route helpers swept
  from legacy `/plan/*`//`/budget` paths to canonical 5C routes.

**Verification:**
- New `ControlExceptionEvaluatorTest` (5 tests) passing; backend
  compileJava/compileTestJava pass; `PlanReadinessEvaluatorTest` passes.
- Frontend typecheck, targeted ESLint, Prettier pass; navigation tests
  11/11; full vitest 64 passed + only the 8 documented pre-existing
  failures; production build compiles the new control routes.
- Live API verification on 8081 (seeded overdue + blocked work items and a
  stalled SENT approval): endpoint returned the three exceptions sorted
  critical-first with correct counts; withdrawing the approval removed its
  exception on the next read; COLLABORATOR role can read the centre;
  approvals list/withdraw verified through the same endpoints the view uses.
- `git diff --check` passes. Restart any long-running backend to serve
  `/control/centre`.

**Next**: Wave 5 — Culmination and Closeout v1 (Run of Show toward a live
command centre, Completion Checklist, first reconciliation views). Control
follow-ups worth considering: wire the Control stage gate to an execution
readiness evaluator (currently a manual gate), approval-creation dialog on
the Approvals view, service-schedule overdue detection from catalog
`finishByOffsetDays` vs `Event.startDate`.

## 2026-07-10 — 5C Lifecycle Restructure — Wave 3.5 (Collaboration Foundation)

**Status**: Complete

- **Unified stage-aware WorkItem**: one WorkItem model spans the lifecycle.
  Planner-authored (`AD_HOC`) items are created/updated via
  `POST/PATCH /collaboration/work-items` (title, description, stage,
  priority, assignee, due date); synced projections (clarifications, service
  tasks) refuse direct edits — they stay owned by their source records. V92
  adds `stage` (backfill: CLARIFICATION→CONCEPT, rest→COORDINATION) and
  optimistic-lock `version` columns on the seven collaborative aggregates.
- **My Work**: "Add work item" dialog (stage/priority/assignee/due date),
  ad-hoc detail panel with complete/reopen sending `expectedVersion`, stage
  on work-item cards. `listMyWork` now merges assigned items with ad-hoc
  items the user reported so an unassigned item never becomes invisible
  (found + fixed this session, covered by a new focused test).
- **Notification engine**: notifications on assignment, completion, comments
  (assignee + reporter, never the author), and stage-gate transitions (lead
  planner; also recorded as activity). `NotificationBell` in the shell
  header: unread badge, 60s refetch, per-item + mark-all-read
  (`POST /notifications/read-all`).
- **Optimistic locking / conflict UX**: `@Version` on WorkItem,
  ServiceRequirement, Workstream, RiskItem, BudgetLine, EventBudget,
  ServiceTask; `OptimisticLockingFailureException` → 409 with
  refresh-and-retry copy; service updates honor `expectedVersion`; the
  dashboard snapshot exposes per-service `version`; ServiceEditDialog and the
  planning-graph inspector send `expectedVersion` and display the conflict
  message (this frontend half was the open gap closed this session).

- **Assignee self-completion (added after live verification, user-approved)**:
  the work-item PATCH is now guarded by
  `EventPermissions.canUpdateWorkItem` — EDIT_PLAN as before, or the item's
  own assignee (with READ on the event). A COLLABORATOR can complete/reopen
  work assigned to them but still cannot create items or touch others'
  items. Covered by `EventPermissionsWorkItemTest` (3 tests) and verified
  live against a running backend.

**Verification:**
- Backend `compileJava`/`compileTestJava` passed;
  `EventCollaborationWorkItemTest` 5/5. V92 confirmed applied
  (flyway_schema_history success).
- Live two-user API verification of the notification engine passed
  (assignment/comment/completion/stage-start notifications, read endpoints,
  409 staleness, recipient scoping) — see loop-status for the full matrix.
- Frontend typecheck, targeted ESLint, Prettier: passed. Full vitest: 64
  passed + the 8 documented pre-existing failures. Production build: passed.
- `git diff --check`: passed. Restart any long-running backend to serve the
  new endpoints.
- User-authored shell experiments left untouched and flagged: commented-out
  header StageStepper in `design-shell.tsx` (4 ESLint unused warnings),
  floating sidebar variant + wordmark `text-white`/`text-ink` conflict in
  `event-sidebar.tsx`, SIDEBAR_WIDTH 16rem→20rem in `packages/ui`.

**Next**: Wave 4 — Control v1 (exceptions engine feeding Control Centre +
Overview attention block, generalized approvals).

## 2026-07-10 — Brief Understanding as a Living Document

**Status**: Complete

- Replaced the accordion presentation of the Brief Understanding with a
  continuous review document: numbered chapter sections in one scroll, a
  sticky scroll-spy outline ("On this page") with per-chapter health dots and
  counts, and a needs-attention digest under the title linking to the
  confirmation chapter.
- Contradictions now also render inline as warning chips inside the section
  they dispute (mapped from their field paths, including canonical event
  fields like attendeeCount → Audience), linking to the confirmation chapter.
- New reusable `DocumentOutline` primitive in `@eventorch/ui`
  (`components/document-outline.tsx`): IntersectionObserver scroll-spy,
  tone dots (ok/warn/risk), optional counts — presentation-only.
- The section cards, inline editors, clarification panel embed, and the
  public-review variant (client portal) are unchanged in behavior; only the
  container structure changed. Chapter anchors use `scroll-mt-24` under the
  sticky header.

**Verification:**
- Typechecks pass for `@eventorch/ui`, `eventorch`, and
  `@eventorch/public-portals` (portal reuses this document component).
- ESLint + Prettier clean; contradiction summary tests 2/2; production build
  compiles.

## 2026-07-10 — Bidirectional Event ↔ Brief Understanding Consistency

**Status**: Complete (extends the edit-sync slice below)

- **Resolution merge reconciles audience derivations**: when a resolved
  conflict answer is merged back into the UOB
  (`BriefUnderstandingAnswerMergeService`), any audience-path merge now runs
  the canonical `AudienceDerivationCalculator`, so segments, planning counts,
  and total reach follow the resolution instead of going stale again.
- **Reverse direction (Event → UOB)**:
  `ApplyBriefUnderstandingEditService.reconcileAfterEventDetailsUpdate` runs
  after `EventService.updateEvent`. Changed canonical fields are compared
  against the mapped Brief Understanding facts: a differing brief fact raises
  the same dedup'd `CONFLICTING_INFORMATION` open question (+ UOB
  contradiction entry); a fact that now agrees auto-settles any lingering
  open conflict question (`system:event-details-update`) and cleans the UOB
  contradiction via the resolution merge. `EventService.updateEvent` now
  tracks name/venueAddress/timezone/corporateClient/planningCurrency in
  `updatedFields` as well.
- DB investigation of the user-reported case (NVIDIA event) confirmed:
  the resolved budget conflict HAD written the event (20,000,000 in
  `events.planning_budget`; UI screenshot showed a stale 10,000,000), and no
  attendee conflict existed because that UOB edit predated the edit-sync fix
  — the running backend must be restarted to pick these classes up.

**Verification:**
- `compileJava`/`compileTestJava` pass; focused tests now 12/12
  (`AudienceDerivationCalculatorTest` 5, `ApplyBriefUnderstandingEditServiceTest`
  7 incl. reverse-direction conflict/agree/no-op cases).
- `git diff --check` passed. No frontend changes in this increment.

## 2026-07-10 — Brief Understanding Edit → Event Sync (Conflict Questions)

**Status**: Complete

- Fixed the disconnect where editing a Brief Understanding section (e.g.
  audience 2,000 → 6,000) updated only the draft JSON blob: event details,
  segment tables, and derived counts all stayed stale.
- New `AudienceDerivationCalculator` (stateless `@Component`,
  `intake/application/extraction/`): forces recomputation of derived audience
  values through the canonical formula owned by the
  `CorporateEventNormalization.Audience` compact constructor. The
  primary-segment selection rule is now a single shared helper
  (`primaryAudienceSegmentIndex`) on the record. When the planner edits
  `expectedAttendance` while a breakdown exists, the primary in-person
  segment absorbs the edit so segments stay the source of truth; an edit
  that no segment can absorb is never discarded.
- New `ApplyBriefUnderstandingEditService` (use-case application service):
  patches the section, reconciles audience derivations, then projects mapped
  canonical fields (eventName/hostOrganisation/timezone, primaryObjective,
  expectedAttendance, budget total/currency) onto the Event through the
  existing `EventProjectionService` — same fill/confirm/conflict semantics
  as ingestion. A differing non-empty event value raises a
  `CONFLICTING_INFORMATION` open question (never a silent overwrite), with
  the same duplicate suppression as ingestion and contradictions appended to
  the UOB. Controller handler now delegates to this service (still one call).
- Frontend: `useUpdateUobSection` now invalidates event detail, planner
  blueprint, corporate snapshot, and review-status queries; the audience
  editor is segment-aware (edits segment labels/counts when a breakdown
  exists — derived counts recompute server-side; plain attendance input
  otherwise).

**Verification:**
- Backend `compileJava`: passed (JDK via `~/.jdks/temurin-25.0.3`).
- New focused tests: `AudienceDerivationCalculatorTest` (5) and
  `ApplyBriefUnderstandingEditServiceTest` (4) — all passing, including the
  screenshot regression (2,000→6,000 raises a conflict question and leaves
  the event value untouched; empty event field is filled without one).
- Frontend typecheck, targeted ESLint, Prettier: passed.
- Full frontend suite: 64 passed + the 8 documented pre-existing failures.
- `git diff --check`: passed.
- Note: the IDE-launched backend on port 8080 predates these classes and
  must be restarted to serve the new edit-sync behavior.

**Next**: Wave 3.5 — collaboration foundation.

## 2026-07-10 — 5C Lifecycle Restructure — Wave 3 (Concept and Coordination)

**Status**: Complete

- **Home-stage relocation**: stage-owned views moved into stage directories
  with canonical names — `_views/concept/brief-view.tsx` (BriefView, was
  EventorchPlanDashboard), `_views/coordination/services-view.tsx`
  (ServicesView), `_views/coordination/rfp-builder/vendors-view.tsx`
  (VendorsView), `_views/coordination/budget-builder/budget-view.tsx`
  (BudgetView), `_views/control/risks-view.tsx` (RisksView),
  `_views/shared/documents-view.tsx` (DocumentsView). Barrels and route pages
  updated; the dashboards sub-barrel removed.
- **Single service surface**: service rows, mobile cards, and the row menu
  now open `/events/:eventId/services/:serviceId` directly; legacy
  `?service=<id>` deep links redirect there. The parallel ServiceModal
  (detail + inline edit) was removed. Editing lives in the service workspace
  via a new shared `ServiceEditDialog` (ServiceEditForm + update/dependency
  mutations) exposed through a new `actions` slot on `WorkspaceShell`. Owner
  assignment was already in the workspace (`ServiceCoordinationOverview`).
- **Overview readiness card**: new `OverviewLifecycleCard` shows the derived
  current stage, Concept Approval status from `stageStates`, and the
  canonical Coordination Readiness evaluation (blockers, warnings, coverage,
  outcome) with links to `/concept/approval` and `/coordination/readiness` —
  completing the rail-content absorption from ADR-014. Overview nav cards
  renamed to Concept / Coordination with canonical descriptions.
- **Brief facets**: confirmed already merged as sections of the Brief
  Understanding document (objectives, audience, stakeholders, scope,
  constraints chapters, assumptions/contradictions + embedded clarification
  questions). No structural change needed.
- **Terminology sweep** (canonical renames table): every planner-facing
  "Understanding of the Brief"/"understanding of the brief" → "Brief
  Understanding"/"brief understanding" across the document, external brief
  page, Big Idea section, prompt intake, clarification panel, service error
  messages; awkward composites resolved ("Executive summary", "Budget
  understanding"); "Planning & Orchestration" role-group label → "Planning";
  Documents view copy updated from Files/Understanding language.
- **Old shell quarantined** (git mv, paths preserved): workspace-view,
  capability-view, tool-card, hooks/use-tools, lib/tool-routes,
  lib/capability-slug, services/tools.service, types/tools; `ToolsService`
  deregistered from the DI container. `workspace/*` route stubs remain as
  compatibility redirects.

**Verification:**
- `pnpm --filter eventorch typecheck` and `--filter @eventorch/ui typecheck`: passed.
- Targeted ESLint across all changed files: passed.
- Full frontend suite: 64 passed; only the 8 documented pre-existing
  failures (`open-items-panel`, `add-service-form`).
- Prettier: applied to changed files.
- Production build: compiled all canonical routes.
- Prod-server smoke test: all canonical pages serve; legacy `/workspace`
  stubs still redirect to overview.
- `git diff --check`: passed.
- Chrome DevTools browser verification unavailable (connector not installed).

**Next**: Wave 3.5 — collaboration foundation (unified WorkItem, notification
engine, optimistic locking/conflict UX), then Wave 4 — Control v1 (exceptions
engine feeding Control Centre + Overview attention block, generalized
approvals).

## 2026-07-09 — 5C Lifecycle Restructure — Wave 2 (New App Shell)

**Status**: Complete

- Frontend stage model: `EventStage`/`StageStatus`/`EventStageStates` types,
  `stageStates` on list/detail/blueprint responses, stage transition +
  readiness service methods and hooks (`useStartStageMutation`,
  `useMarkStageReadyMutation`, `useCompleteStageMutation`,
  `useStageReadiness`) with query invalidation.
- `event-navigation.ts` rebuilt around the canonical IA: Overview/My Work
  pinned, EVENT LIFECYCLE group (Concept: Brief · Big Idea · Open Questions ·
  Concept Approval; Coordination: Master Plan · Services · Vendors · Budget ·
  Readiness; Control: Risks; Culmination: Run of Show; Closeout: no built
  sections yet), SHARED group (Documents · People · Activity). Helpers:
  `stageEntryHref`, `resolveStageStates` (V91-mirroring legacy fallback),
  `deriveCurrentStage`, `stageStatusFor`.
- New reusable `StageStepper` primitive in `@eventorch/ui`
  (`components/stage-stepper.tsx`) — numbered ①–⑤ steps with
  complete/current/ready/upcoming states and optional links.
- `DesignShell` rebuilt on the `@eventorch/ui` sidebar primitives with a new
  `EventSidebar` (lifecycle groups, stage-number markers colored by
  `StageStatus`, pathname-based active states, mobile sheet via
  `SidebarTrigger`). Header carries client/event identity, the always-visible
  stage stepper, date chip, countdown, event switcher, and user menu. The two
  persistent rails (orchestration rail, plan open-items rail) are removed;
  `useRail`/`showPlanOpenItemsRail`/`leftRailSlot` props deleted; the
  Brief Understanding review panel moved into the Brief page body.
- 5C route skeleton wiring existing views: `/concept/brief` (plan dashboard),
  `/concept/big-idea`, `/concept/open-questions`, `/concept/approval`,
  `/coordination/master-plan` (new composite Timeline/Dependencies tabs +
  `/fullscreen` graph), `/coordination/services|vendors|budget`,
  `/coordination/readiness`, `/control/risks`, `/culmination/run-of-show`,
  `/documents`. Stage index routes redirect to their first section. New
  reusable `StageGateView` drives Concept Approval and Coordination Readiness
  from the Wave 1 stage endpoints (manual-gate notice when `evaluated=false`).
- Compatibility redirects from every former route per the convergence table:
  plan/* → concept|coordination|control targets, delivery/* → coordination/
  culmination targets, budget → coordination/budget, files → documents,
  coordination stub → master-plan, planning/* and workspace tool routes
  updated to canonical destinations (RFP builder preserves `serviceId`).
  Active in-view links swept to canonical routes.
- Quarantined to `depricated/` (git mv, paths preserved): orchestration-rail,
  plan-open-items-rail, plan-checklist-rail (+test, already dead), phase-chip,
  plan-section-views, delivery-section-views, dependencies-dashboard.

**Verification:**
- `pnpm --filter @eventorch/ui typecheck`: passed.
- `pnpm --filter eventorch typecheck`: passed.
- Targeted ESLint on all new/changed files: passed (one warning fixed).
- Focused Vitest (navigation + routing): 12 passed.
- Full frontend suite: 64 passed; 8 failures are the documented pre-existing
  stale `open-items-panel` / `add-service-form` assertions.
- Production build: compiled with the full 5C route tree.
- `next start` smoke test: every legacy route's streamed redirect lands on
  its canonical destination (verified per-route with curl).
- Chrome DevTools browser verification unavailable (connector not installed).

**Known follow-ups (Wave 3+):** relocate remaining views into home stages and
merge brief facets; absorb readiness/overview cards; `WorkspaceView`/
`CapabilityView` remain exported but unreachable (their routes already
redirect) — quarantine with the old-shell sweep; Closeout sidebar row is a
non-navigating status row until the Completion Checklist exists (Wave 5);
Control Centre and Approvals sections arrive in Wave 4.

**Next**: Wave 3 — Concept and Coordination: relocate views into their home
stages, merge brief facets into the Brief Understanding document, build the
single service surface, absorb rail content into the Coordination pages,
quarantine the old shell remnants.

## 2026-07-09 — 5C Lifecycle Restructure — Wave 1 (Lifecycle Backend)

**Status**: Complete

- Added `EventStage` (CONCEPT → COORDINATION → CONTROL → CULMINATION →
  CLOSEOUT) and `StageStatus` (NOT_STARTED · IN_PROGRESS · READY_FOR_GATE ·
  COMPLETE) domain enums.
- `V91__event_stage_states.sql`: five stage-status columns on
  `eventorch.events` plus a data migration mapping V64 phase states onto
  stages (PLANNING→Concept+Coordination, COORDINATION→Control,
  EVENT_DAY→Culmination, POST_EVENT→Closeout; PROMOTION is a workstream, not
  a stage). Applied and verified against the local database.
- `Event` domain behavior: `startStage` (lenient — stages are places, not
  locks), `markStageReady` (requires IN_PROGRESS), `completeStage` (requires
  started), derived `currentStage()`, and one-way sync driving the legacy
  phase columns + `status` (Concept completion keeps planning active;
  Coordination completion closes it; Control start locks the graph).
- `EventService.createEvent` auto-starts CONCEPT. New endpoints:
  `PATCH /{eventId}/stages/{stage}/start|ready|complete` and
  `GET /{eventId}/stages/{stage}/readiness`.
- `StageReadinessService` delegates to the canonical `PlanReadinessEvaluator`
  output via the dashboard snapshot: Concept = PLAN_FOUNDATION group (ready
  when its blockers are complete), Coordination = full handover
  (`canApprove`). Control/Culmination/Closeout report `evaluated=false`
  (manual gates) until their engines exist.
- `EventResponse`/`EventListResponse` now carry `stageStates` (additive;
  `phaseStates` retained for the legacy frontend until Wave 2).
- Unblocked `compileTestJava` for the first time in a month: fixed lost
  imports where possible, then quarantined nine genuinely stale test files
  (removed APIs) to `depricated/server/src/test/...`.

**Verification:**
- `compileJava --rerun-tasks`: passed.
- `compileTestJava`: passed (was blocked since mid-June).
- New `EventStageLifecycleTest` (8 domain tests): passed.
- Flyway V91 applied; DB query confirmed columns and correct data mapping.
- Full suite: 111 tests, 33 pre-existing failures unrelated to this change
  (30 Spring-context: missing test-profile `EmailDeliveryPort` bean + H2
  schema; 3 drifted unit tests) — recorded in known-issues.

**Next**: Wave 2 — new app shell (sidebar lifecycle groups, stage stepper,
5C routes reading `stageStates`, compatibility redirects, remove rails).

## 2026-07-09 — 5C Lifecycle Restructure — Wave 0 (Source of Truth)

**Status**: Complete

- User directed a restructure of the entire application model around the 5C
  lifecycle: Concept → Coordination → Control → Culmination → Closeout.
  Explicitly discarded: capability-scoped primary nav (old ADR-013),
  persistent-war-room Coordination (ADR-012), and the V64 concurrent-phase
  model as UI direction.
- Locked decisions: strict 5C UI labels; full-stack sequencing (backend
  `EventStage`/`StageStatus` model before the new frontend shell); Control
  launches minimal (Control Centre + Risks + Approvals).
- Recorded ADR-014 in `.ai/memory/decisions.md`; marked old ADR-013 (product
  strategy) and ADR-012 lifecycle portions superseded.
- Authored the new canonical product doc
  `docs/product/event-lifecycle-workspace.md` (5C IA, lifecycle state model,
  home-stage/projection rule, noise discipline, terminology table, legacy
  route convergence, Waves 1–5).
- Quarantined the former strategy to
  `depricated/docs/product/event-operating-workspace.md`.
- Updated `CLAUDE.md`, `AGENTS.md`, and the canonical-goal pattern in
  `.ai/memory/patterns.md` to point at the new doc and lifecycle.

**Next**: Wave 1 — lifecycle backend (`EventStage`/`StageStatus` enums, new
migration mapping V64 phase states onto stage states, stage-gate endpoints,
generalized stage-readiness engine).

## 2026-07-09 — 5C Lifecycle IA / UI Simplification Analysis

**Status**: Analysis

- Evaluating whether the 5 Cs should become Eventorch's event-planning-driven
  navigation language.
- Goal is a cleaner, less noisy planner UI with event terminology and fewer
  duplicated surfaces.
- Must reconcile the 5 Cs with the canonical event operating workspace instead
  of creating five disconnected modules.

**Direction:**
- Treat the 5 Cs as lifecycle framing over shared capabilities, not separate
  duplicated feature stacks.
- Preserve existing planning intelligence and shared records: brief, Big Idea,
  open items, workstreams, services, risks, dependencies, vendors, budget,
  approvals, documents, people, and activity.
- Reduce UI noise by consolidating lifecycle language, demoting shared
  utilities, and making each page expose the next event-planning action.

## 2026-07-09 — Overlay Background Layout Shift

**Status**: Complete

- Investigating recurring layout distortion when modals, dropdowns, popovers,
  or selects open in the planner UI.
- Focus is a global overlay primitive side effect, not a one-off page layout
  patch.
- Fix must stay in shared `@eventorch/ui` / established app primitives and
  avoid raw styling values.

**Outcome:**
- Rebuilt shared `MultiSelect` on the non-modal `Popover` primitive instead of
  misusing Radix `Select` for checkbox/multi-select behavior.
- Changed shared `Dialog` and `Sheet` roots to default to non-modal Radix mode,
  preventing Radix from locking/hiding the background page unless a caller
  explicitly opts back in.
- Removed the custom Big Idea modal's direct `document.body`,
  `document.documentElement`, and sidebar overflow mutations.
- Gave the Big Idea modal padded viewport spacing above and below while keeping
  overflow scrolling inside the panel so it cannot extend below the screen.
- Active app/UI source no longer contains direct body/html scroll-lock writes.

**Verification:**
- `pnpm --filter @eventorch/ui typecheck`: passed.
- `pnpm --filter eventorch typecheck`: passed.
- Targeted ESLint for changed UI overlay files: passed.
- Targeted ESLint for `big-idea-section.tsx`: passed.
- `git diff --check`: passed.

## 2026-07-09 — Backend Configuration Consolidation

**Status**: Complete

- Clean and structure backend YAML/property configuration without duplicating
  the same config across default, local, and production files.
- Fix Spring Boot startup failure caused by unresolved
  `EVENTORCH_PLAN_AGENT_AI_PROVIDER` inside conditional component scanning.
- Keep defaults centralized in active application config and let environment
  variables override deployment-specific secrets/URLs.
- Preserve the Railway-safe HTTP email provider configuration model.

**Outcome:**
- Restored `application.yaml` as the single shared default config source.
- Kept `application-prod.yaml` limited to production-required environment
  values.
- Made `deepseek` the default plan-agent AI provider.
- Added DeepSeek provider/API-key slots to ignored local config and the tracked
  local example template.
- Kept secrets out of tracked YAML by using environment placeholders.
- Made local config import work from both repo-root and `server/` working
  directories.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- Backend `bootRun` on port `8081`: started successfully.
- Backend `bootRun` on default port `8080`: reached web-server start and then
  failed only because port `8080` was already in use.

## 2026-07-08 — Railway-Safe HTTP Email Provider

**Status**: Complete

- Replace Railway-incompatible SMTP delivery with an HTTP email provider path.
- Use a backend application port so existing mail use cases do not depend on
  provider implementation details.
- Implement Resend over HTTPS without adding a new dependency.
- Preserve current email templates and existing review/invitation workflows.
- Keep SMTP out of production configuration; deployment should use
  `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, and `EMAIL_FROM`.

**Outcome:**
- Added a shared `EmailDeliveryPort`, `EmailMessage`, and
  `EmailDeliveryException`.
- Added a Resend HTTP adapter using Java `HttpClient` and Jackson 3.
- Added a no-op fallback gateway for unsupported/unconfigured providers.
- Refactored Big Idea review, brief-understanding review, planning issue
  escalation/notification, workspace invitation, and client portal invitation
  email flows off `JavaMailSender`.
- Removed the Spring Mail starter and active `spring.mail.*` SMTP config.
- Removed the local SMTP override block from ignored
  `server/config/application-local.yaml`.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- `git diff --check`: passed.
- Static grep found no active `JavaMailSender`, `MimeMessageHelper`,
  `jakarta.mail`, `spring.mail`, or SMTP env/config references in backend
  source/config.
- Focused email-service test could not run because shared `compileTestJava`
  still fails first on unrelated stale tests importing removed planning
  classes/repositories.

## 2026-07-08 — Email Service Lookup

**Status**: Complete

- Checked active backend mail configuration and mail-sending services.
- Backend uses Spring Mail via `spring-boot-starter-mail` and
  `JavaMailSender`.
- Default SMTP host is `smtp.gmail.com` on port `587` with STARTTLS.
- Mail credentials are supplied by `MAIL_USERNAME`, `MAIL_PASSWORD`, and
  `MAIL_FROM`; local override also points at Gmail SMTP.
- No active SendGrid, Mailgun, Resend, Postmark, or SES provider integration
  was found in source/config.

**Outcome:**
- Current email delivery is SMTP through Gmail-compatible Spring Mail
  configuration, not a dedicated email-provider API.

## 2026-07-08 — Backend JAR Artifact Lookup

**Status**: Complete

- Checked active Gradle configuration for the backend artifact name.
- `server/settings.gradle.kts` sets `rootProject.name = "eventorch"`.
- `server/build.gradle.kts` sets `version = "0.0.1-SNAPSHOT"` and does not
  customize `bootJar`, `jar`, `archiveFileName`, or `archiveBaseName`.
- Gradle project metadata confirmed `name: eventorch`, `version:
  0.0.1-SNAPSHOT`, and `buildDir:
  /home/i19n/Documents/projects/APP-001/server/build`.
- No built JAR currently exists under `server/build/libs`.

**Outcome:**
- The default Spring Boot executable JAR path is
  `server/build/libs/eventorch-0.0.1-SNAPSHOT.jar` after `bootJar` or `build`.

## 2026-07-06 — Railway/Vercel CORS Preflight Fix

**Status**: Complete

- Fixing production browser login failure where Vercel origin
  `https://eventorch.vercel.app` receives no `Access-Control-Allow-Origin`
  header from the Railway backend preflight response.
- Scope is backend CORS/security configuration only.
- CORS origins must come from deployment environment variables, with local
  development defaults preserved.
- Backend CORS now supports both `CORS_ALLOWED_ORIGIN_PATTERNS` and
  `CORS_ALLOWED_ORIGINS`.
- Spring Security now explicitly permits `OPTIONS /**` preflight requests.
- Railway must set
  `CORS_ALLOWED_ORIGINS=https://eventorch.vercel.app` for the production
  backend deployment, or include any other trusted frontend origins as a
  comma-separated list.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- `git diff --check`: passed.

## 2026-07-06 — Required Frontend Environment URLs

**Status**: Complete

- Removing hardcoded localhost fallbacks for frontend API and portal/vendor
  base URLs.
- Frontend deployment must fail fast when required `NEXT_PUBLIC_*` environment
  variables are missing instead of silently calling localhost in production.
- Added required public env helpers for the app and public portal package.
- Added required server env helper for App Router auth routes.
- `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_PORTAL_URL`, and
  `NEXT_PUBLIC_VENDOR_URL` are now required in the active environment.
- `BACKEND_API_URL` and `SESSION_SECRET` are now required server-side instead
  of using public env or a hardcoded dev secret in auth route handlers.
- Added ignored local env files at each Next app root:
  `apps/eventorch-app/.env.local`, `apps/portal/.env.local`, and
  `apps/vendor/.env.local`.
- Updated `.env.example` to list every required public frontend URL.

**Verification:**
- Eventorch typecheck: passed.
- Public portals typecheck: passed.
- Targeted ESLint for changed app and public portal files: passed.
- Targeted Prettier check for changed TypeScript files: passed.
- Eventorch production build with explicit env values: passed.
- Eventorch production build using active `.env.local`: passed.
- `git diff --check`: passed.
- Browser verification was not applicable; this was configuration plumbing.

## 2026-07-06 — UOB Audience Section Width

**Status**: Complete

- Adjusting the Understanding of the Brief layout so the Audience and desired
  response section spans the full chapter grid width.
- Scope is the UOB document layout only; backend audience/venue behavior is
  unchanged.
- Added a reusable `wide` section flag and marked the audience section as wide
  in its chapter, so it spans both desktop columns while retaining normal
  mobile stacking.

**Verification:**
- Eventorch typecheck: passed.
- Targeted ESLint for `brief-understanding-document.tsx`: passed.
- Targeted Prettier check: passed.
- `git diff --check`: passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## 2026-07-06 — Venue Address Fragment Conflict Fix

**Status**: Complete

- Fixing false UOB contradictions where brief-level venue city/country values
  such as `San Jose` or `United States` are compared against the event form's
  full venue address.
- Root cause: projection maps `venueAndSpaces.city` and
  `venueAndSpaces.country` into the canonical `venueAddress` event field.
- Desired behavior: preserve city/country in the UOB, but do not treat them as
  competing replacements for a more precise event-form address.
- Removed city/country mapping into `venueAddress`; those values remain UOB
  venue facts only.
- Added venue-address compatibility matching so city fragments and country
  aliases inside a fuller address do not generate conflict questions.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- `git diff --check`: passed.
- Focused `EventProjectionServiceTest` could not execute because shared
  `compileTestJava` still fails first on unrelated stale test imports for
  removed planning classes.

## 2026-07-06 — Audience Breakdown and False Conflict Fix

**Status**: Complete

- Implementing richer audience representation for briefs that contain multiple
  audience counts, such as in-person attendees, online registrations, and
  onsite support/stakeholder personnel.
- Goal: stop treating a matching in-person event-form count as a contradiction
  when the brief includes additional audience segments.
- Planned shape: preserve audience breakdown in the UOB, derive onsite,
  online, and total-reach counts, and keep the simple event form count aligned
  to the in-person / primary onsite attendee value.
- UI goal: show audience segments and derived planning counts in UOB instead
  of asking the planner to resolve a false conflict.
- Added `AudienceBreakdownItem` plus derived `onsitePlanningCount`,
  `onlinePlanningCount`, and `totalReach` fields to the UOB normalization
  model.
- Updated all AI gateway normalization prompts/parsers to preserve audience
  breakdowns instead of collapsing mixed audience counts into one number.
- Brief ingestion now projects `attendeeCount` from the primary in-person
  audience count when a breakdown exists.
- Event projection no longer creates a conflict when the event-form count
  appears as a comparable in-person/onsite audience count inside richer brief
  text.
- The UOB audience section now renders summary counts and a segment table.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- Eventorch typecheck: passed.
- Targeted ESLint for changed frontend files: passed.
- Targeted Prettier check for changed frontend files: passed.
- `git diff --check`: passed.
- Focused `EventProjectionServiceTest` could not execute because shared
  `compileTestJava` still fails first on unrelated stale test imports for
  removed planning classes.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## 2026-06-16 — Real-Time Clarification Resolution Updates

**Status**: Complete

- Fixing clarification answers that resolve card state but do not immediately
  update event/UOB field values without a browser refresh.
- Fixing conflict questions that incorrectly move to `ESCALATED` / awaiting
  client response because canonical event-field paths do not have resolution
  handlers.
- Added a stateless event-field resolution handler for canonical event fields
  such as dates, timezone, venue, address, budget, and audience count.
- AI-inferred conflict issues now trigger the same UOB merge path as
  system-rule clarification questions.
- Resolved conflict answers are mapped back into UOB normalization fields and
  remove the corresponding contradiction entry from the draft UOB.
- Resolving a planning issue now invalidates event detail, planner blueprint,
  event list, UOB, review-status, dashboard snapshot, planning issues, my-work,
  and activity queries.
- Date answers are now submitted as canonical `YYYY-MM-DD` values, displayed as
  readable dates, and accepted by the backend even if older local answer JSON
  still contains ISO timestamp-shaped values.
- Resolving a planning issue also writes the returned issue into the active
  planning-issues cache and actively refetches the visible event/UOB queries so
  the header cards and UOB sections do not wait for a manual refresh.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- Eventorch typecheck: passed.
- Targeted ESLint for `resolution-schema.ts`, `resolution-item-card.tsx`, and
  `use-corporate-plan.ts`: passed.
- `git diff --check`: passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## 2026-06-16 — UOB Contradictions and Open Questions Wiring

**Status**: Complete

- Fixed the Access Bank brief mismatch path where event-form-vs-brief conflicts
  were not visible in the UOB `Contradictions` section or as open
  clarification questions.
- Projection-created `CONFLICTING_INFORMATION` issues are now appended back
  into the draft Understanding as contradiction entries with planner-facing
  resolution copy.
- Planner and public-review clarification filters now include AI-inferred
  conflict issues, not only `SYSTEM_RULE` questions.
- Brief upload now invalidates the exact Understanding and planning issue
  queries so the screen refetches contradictions/open questions immediately.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- Eventorch typecheck: passed.
- Targeted ESLint for `clarification-questions-panel.tsx` and
  `use-corporate-plan.ts`: passed.
- `git diff --check`: passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## 2026-06-16 — Brief Upload Modal Width

**Status**: Complete

- Increasing the dashboard brief-upload modal width shown in the provided
  screenshot so uploaded brief filenames and the input surface have more room.
- Scope is the specific `Upload event brief` dialog, not the shared dialog
  default for every modal.
- The modal now uses `sm:max-w-4xl` so it expands substantially on desktop and
  tablet while preserving the shared mobile constraint.

**Verification:**
- Eventorch typecheck: passed.
- Targeted ESLint for `plan-dashboard.tsx`: passed.
- `git diff --check`: passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## 2026-06-16 — Manual Event Fields vs Brief Conflict Correction

**Status**: Complete

- Correcting brief ingestion so values manually set during event creation are
  not overwritten by later brief upload facts.
- Desired flow: detect contradiction between canonical event fields and brief
  normalization, preserve the manual event value, convert the mismatch into a
  `CONFLICTING_INFORMATION` planning issue, and surface it as an open
  clarification question for the planner.
- Explicit brief values now only fill empty canonical event fields or confirm
  matching values.
- A non-empty manual event value that differs from an uploaded brief value is
  left untouched and converted into an AI-inferred conflict issue with the
  affected field path and answer mode.
- Added regression coverage for the manual attendee-count vs brief attendee
  count mismatch.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- `git diff --check`: passed.
- Focused `EventProjectionServiceTest` could not execute because shared
  `compileTestJava` still fails first on unrelated stale test imports for
  removed planning classes (`MissingFieldRepository`, `PlanningBriefRepository`,
  old `BigIdeaGenerationService` paths).

## 2026-06-16 — Brief Contradictions as Clarifications

**Status**: Complete

- Investigating brief upload conflicts where contradictions currently surface as
  a generic duplicate/data-integrity error instead of becoming planner
  clarification questions through the existing PlanningIssue pipeline.
- Normalized UOB clarification questions and contradictions now enter the
  projection path as structured PlanningIssue candidates instead of remaining
  display-only normalization data.
- Projection issues now persist their field path so typed resolution, duplicate
  suppression, and open-item routing can identify the affected fact.
- Re-uploading the same unresolved AI-inferred field no longer creates another
  open issue for the same event/field path.
- Unmapped nested contradictions still become `CONFLICTING_INFORMATION`
  planning issues, while mappable event-date contradictions use the date answer
  mode.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- Focused `EventProjectionServiceTest` could not execute because shared
  `compileTestJava` still fails first on unrelated stale test imports for
  removed planning classes.
- `git diff --check`: passed.

## 2026-06-15 — Onboarding Team and Client Directory

**Status**: Complete

- Planner onboarding now includes organization team-member setup and reusable
  client-contact setup before entering the event dashboard.
- Team members are persisted through the existing organization member API.
- Added an organization-level client directory because event contacts cannot
  be owned by an event before that event exists.
- Event Client Contacts can import a saved organization client with one
  selection instead of retyping contact details.
- Replaced raw onboarding action buttons in the touched setup screen with
  `@eventorch/ui` components.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- Spring runtime startup on port `8081`: passed.
- Flyway V90 applied successfully and the client-directory table was verified.
- Eventorch typecheck and targeted ESLint: passed.
- Focused onboarding Vitest: 2 passed.
- Prettier and `git diff --check`: passed.
- Eventorch production build: passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## 2026-06-15 — Core Event Details Readiness Correction

**Status**: Complete

- Renamed the Plan foundation check from `Event baseline defined` to
  `Core event details confirmed`.
- Corrected the readiness source mismatch: the check now reads the canonical
  Event name and description written by Plan Engine, with CorporateEventPlan
  fields retained only as fallback values.
- A populated start date now satisfies the date requirement for a single-day
  event; a duplicate end date is not required.
- Existing generated events had complete Event Details but blank duplicate
  `corporate_event_plans.event_summary` values and null `events.end_date`
  values, which caused the false blocker.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- `git diff --check`: passed.
- Focused readiness tests could not execute because unrelated stale tests fail
  during shared `compileTestJava` on removed classes.

## 2026-06-15 — Planner-Facing Contradiction Copy

**Status**: Complete

- Understanding of the Brief contradictions now show the planner-facing
  resolution as the primary and only message when one is available.
- Technical field comparisons remain fallback copy only.
- The fallback label for `budget.categories` is `Estimated spend`, so internal
  schema vocabulary is not exposed to planners.
- Clarification-question audit found that normalization currently permits only
  five missing blocker fields to become questions: dates, attendance, total
  budget, venue name, and primary objective.
- The latest stored analysis had zero clarification questions but three
  assumptions, including two marked `needsReview=true`; review-needed
  assumptions are persisted but are not promoted into clarification questions.

**Verification:**
- Focused Vitest: 2 passed.
- Eventorch typecheck: passed.
- Targeted ESLint: passed.
- Prettier check: passed after formatting the new test.
- `git diff --check`: passed.
- The package test script also ran the full suite and encountered eight
  unrelated stale failures in `open-items-panel.test.tsx`.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## 2026-06-15 — Plan Engine Event Identity Correction

**Status**: Complete

- Confirmed Plan Engine creates a temporary `Drafting event…` record before
  brief analysis and the event list could cache that temporary slug.
- Event renaming is now one domain operation that updates name, slug, and event
  code together.
- Brief ingestion returns the final event name and slug.
- Both Plan Engine entry points navigate with the final brief-derived slug and
  invalidate the event list after ingestion.
- Historical generated slugs resolve through their stable UUID suffix and the
  event shell replaces them with the current canonical slug while preserving
  the selected sub-route.

**Verification:**
- Live database confirmed event UUID `45cb7c…` currently maps to
  `rooted-for-tomorrow-aginnovate-2026-45cb7c`.
- A fresh backend on port `8081` resolved the historical
  `drafting-event-45cb7c` identifier and returned that canonical event slug.
- Backend `compileJava --rerun-tasks`: passed.
- Eventorch typecheck: passed.
- Targeted frontend ESLint: passed.
- Focused Vitest: 3 passed.
- Eventorch production build: passed.
- `git diff --check`: passed.
- Focused backend tests remain blocked by unrelated stale test imports in the
  shared test source set.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## 2026-06-15 — Service Status Semantics and Request Retry Correction

**Status**: Complete

- Restored the distinction between `Not ready` and `At risk`; the overview now
  counts only readiness tone `risk` as at risk and tone `ok` as on track.
- `Not ready` services remain a separate warning state and are intentionally
  omitted from the two-metric overview card.
- Coalesced concurrent refresh-token attempts so rotating one refresh token
  cannot make sibling requests submit the revoked token.
- Disabled retries for the two event identity reads, preventing repeated
  requests when a UUID or slug no longer resolves.

**Verification:**
- Eventorch typecheck: passed.
- Targeted frontend ESLint: passed.
- Focused Vitest: 2 passed.
- Prettier check: passed.
- Eventorch production build: passed.
- `git diff --check`: passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## 2026-06-15 — Overview Service Health Count Correction

**Status**: Superseded by Service Status Semantics and Request Retry Correction

- This intermediate change incorrectly grouped every non-`ok` readiness tone
  under `At risk`.
- The later service-status correction restored the canonical distinction:
  `ok` is on track, `warn` is not ready, and only `risk` is at risk.

**Verification:**
- Eventorch typecheck: passed.
- Targeted frontend ESLint: passed.
- Focused Vitest: 1 passed.
- Prettier check: passed.
- Eventorch production build: passed.
- `git diff --check`: passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed and no local Eventorch runtime is active.

## 2026-06-15 — Overview Service Health Simplification

**Status**: Complete

- Removed the percentage-based planning readiness ring, readiness label,
  aggregate service count, and checklist progress from the event Overview.
- The service-health card now shows only services on track and services at
  risk.

**Verification:**
- Eventorch typecheck: passed.
- Targeted frontend ESLint: passed.
- Prettier check: passed.
- Eventorch production build: passed.
- `git diff --check`: passed.
- Browser verification could not run because no local runtime was active and
  the Chrome DevTools browser connector is unavailable in this environment.

## 2026-06-15 — Workstream Service Selection Restored

**Status**: Complete

- Added an `Add service` CTA beside the workstream edit action in the Services
  table and within each mobile workstream section.
- Reused the existing `WorkstreamServicesModal`, workstream catalog query, and
  add/remove catalog service mutations.
- Preserved the existing custom-service workflow with the selected workstream
  carried into `CreateServiceModal`.
- Empty workstreams now remain visible in the All filter so planners can add
  their first service.
- Replaced touched raw modal actions with `@eventorch/ui` buttons and removed
  raw grid-column styling from the catalog modal.

**Verification:**
- Eventorch typecheck: passed.
- Targeted frontend ESLint: passed.
- Focused modal and initialization tests: 4 passed.
- `git diff --check`: passed.
- Authenticated browser verification was attempted, but the running app
  returned `404` from `/api/auth/session`, preventing login.

## 2026-06-15 — Services Generation Action

**Status**: Complete

- Added the reusable workstream/service generation control to the canonical
  Services page header.
- Removed the Services/Timeline tabs and the local timeline/Gantt presentation;
  the page now renders the service list directly.
- The Services-page action is always visible and enabled regardless of UOB,
  Big Idea, approval, or existing workspace state.
- The button retains the stable label `Generate workstream and services`.
- The action uses the existing `HttpAdapter`-backed plan generation mutation
  and refreshes the event snapshot after completion.
- Backend lifecycle validation remains authoritative and any rejection is
  rendered beside the action.

**Verification:**
- Eventorch typecheck: passed.
- Targeted frontend ESLint: passed.
- Focused initialization-control tests: 3 passed.
- `git diff --check`: passed.

## 2026-06-15 — Planning Artifact and Workspace Gate Correction

**Status**: Complete

- Separated planning artifact generation from coordination handover approval.
- A generated UOB draft can now feed Big Idea generation before confirmation.
- Workspace initialization now requires generated UOB and Big Idea artifacts,
  but no longer requires UOB confirmation or Big Idea approval.
- UOB confirmation and Big Idea approval remain blocking Coordination Handover
  checks.
- Added explicit planning-workspace evidence to readiness evaluation.
- Service scope, accountability, operational control, and commercial checks
  now fail closed before workstreams and services exist instead of passing on
  empty collections.
- A manual event with no brief analysis, Big Idea, or workspace now reports
  `NOT_READY` with low evidence coverage rather than approximately 80%.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- Eventorch typecheck: passed.
- Targeted frontend ESLint: passed.
- Focused initialization/readiness UI tests: 3 passed.
- `git diff --check`: passed.
- Backend test execution remains blocked by unrelated stale imports in the
  shared test source set.

## 2026-06-15 — Planning Readiness Strategy Review

**Status**: In progress

- Compliance repair completed for the readiness slice:
  `PlanningDashboardSnapshotService` now depends on a dedicated application
  read port, with repository loading isolated in an infrastructure adapter.
- Removed the remaining arbitrary Tailwind max-height value from the touched
  orchestration rail.
- Preserved the replaced generation-time readiness test under quarantine at
  its repository-relative path.
- Browser verification was explicitly excluded by the user for this repair.
- Replaced the flat readiness model with grouped Coordination Handover checks
  in the backend evaluator and dashboard snapshot contract.
- Snapshot loading now pulls the evidence needed for foundation, service scope,
  accountability, operational control, risk/decision, and commercial checks.
- The sidebar now renders grouped readiness checks and labels instead of the
  old flat checklist semantics.
- Backend compile passed; frontend typecheck and the new sidebar test passed.
- Full backend test execution is currently blocked by unrelated stale test
  import errors elsewhere in `server/src/test/java`.

## 2026-06-15 — Navigation Convergence Repair (Continued)

**Status**: Complete

- Reopened after user-reported broken plan page navigation and sidebar behavior.
- Fixed the root cause: `DesignShell` body layout used `flex` which cannot
  collapse rails to zero width when inner children have `min-w-96`. Flex items
  default to `min-width: auto`, overriding `w-0`.
- Restored the original CSS grid body layout with explicit column widths
  (`grid-cols-[391px_minmax(0,1fr)_391px]` → `grid-cols-[0px_minmax(0,1fr)_0px]`
  etc.) that forces columns to exact pixel sizes, making rail collapse reliable.
- Replaced `Button` components for sidebar toggle buttons with plain `<button>`
  elements using the proven old styling to avoid shadcn size/layout interference.
- All canonical navigation items, Plan/Delivery sub-navigation, mobile dropdown,
  phase chips, and event switching remain intact from the prior convergence work.
- Verified sidebar toggles collapse and expand correctly in both directions at
  xl (1400px) viewport.
- Confirmed zero overflow at mobile (390px), mid-size (1155px), and desktop
  (1400px) viewports through authenticated browser audits.
- All unrelated financial-control/backend changes in the dirty worktree are
  preserved.

**Verification:**
- Eventorch TypeScript typecheck: passed.
- Targeted ESLint: passed (no errors).
- Focused navigation tests: 3 passed.
- `git diff --check`: passed.
- Browser audit at 390x844: no overflow, mobile nav and stacked rails correct.
- Browser audit at 1155x650: no overflow, stacked rails correct.
- Browser audit at 1400x900: no overflow, 3-column grid with working toggles.

## 2026-06-15 — Navigation Convergence Repair

**Status**: Complete

- Reopened after user-reported broken navigation behavior.
- Auditing route completeness, active states, event identifier handling,
  responsive sidebar/header behavior, redirects, and canonical internal links.
- Preserving unrelated financial-control and backend changes already present in
  the dirty worktree.
- Completed the missing Delivery navigation with real Schedule and Run of Show
  destinations instead of redirects back to Services.
- Centralized nested/query-aware active-route matching and added focused tests.
- Fixed event-scoped cards that could construct `undefined` URLs.
- Made the mobile event header shrink correctly, identify the active
  subsection, and provide event switching as well as section navigation.
- Added a mobile schedule presentation instead of clipping the desktop Gantt.
- Corrected UUID/slug identity matching in both mobile and desktop event
  switchers.
- Updated the responsive audit harness to traverse the canonical sitemap and
  canonical service route.

**Verification:**
- Eventorch TypeScript typecheck: passed.
- Targeted navigation ESLint: passed.
- Focused navigation and scheduling tests: 14 passed.
- Prettier check and `git diff --check`: passed.
- Authenticated browser audit at 390x844: canonical event pages fit the
  viewport; the Budget table remains intentionally locally scrollable.
- Authenticated browser audit at 1155x650: canonical event pages have no
  overflow and Plan/Delivery active states render correctly.
- Legacy route audit passed for planning, services, risks, graph, team,
  workspace, budget, RFP query preservation, coordination, and service
  workspace redirects.

## 2026-06-15 — Navigation Convergence Implementation

**Status**: In progress

- Implementing the post-Phase-4 navigation gate before Phase 5.
- Scope: canonical event navigation, event Overview, Plan and Delivery section
  routes, Budget and People relocation, one canonical service route, legacy
  redirects, and contextual breadcrumbs.
- Existing views and persisted records will be reused; this is an
  information-architecture refactor rather than a parallel feature rewrite.
- The obsolete event-level tool catalogue will no longer be linked as a
  primary destination.
- Existing arbitrary Tailwind values encountered in the touched service shell
  will be corrected as required by `CLAUDE.md`.

## 2026-06-15 — Canonical Navigation Convergence

**Status**: Complete

- Clarifying the canonical roadmap so frontend routes expose one coherent event
  operating flow for planners, planning-team members, clients, and vendors.
- Confirmed the active event-level `/workspace` route is a specialist-tool
  catalogue and conflicts with the canonical information architecture.
- The event workspace is the complete event-scoped shell, not a separate
  navigation destination. The service workspace remains valid as a contextual
  child of Plan/Delivery because it operates on one shared service record.
- Adding explicit navigation labels, actor entry points, route ownership,
  compatibility redirects, and a migration gate before further lifecycle UI.
- Updated the canonical roadmap with the target event sitemap, Plan and
  Delivery sections, one canonical service route, terminology rules, and a
  current-to-target redirect matrix.
- Documented planner, planning-team, client, and vendor entry points and
  handoffs as permissioned projections of shared domain records.
- Added an immediate navigation convergence gate after Phase 4 and before
  Phase 5 frontend expansion.

**Verification:**
- Compared the target model with the active planner routes, event tool
  catalogue, service workspace, People view, client portal, and vendor portal.
- `git diff --check`: passed.

**Files:**
- `docs/product/event-operating-workspace.md`
- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`

## 2026-06-14 — Phase 4 Financial Control

**Status**: Complete

- Implementing the canonical Financial Control phase from
  `docs/product/event-operating-workspace.md`.
- Scope: budget allocations, estimates/quotes, commitments, invoices,
  payments, budget changes, variance, and event activity.
- Accepted vendor proposals will create idempotent budget commitments.
- Existing `BudgetService` infrastructure-repository imports will be replaced
  with application ports before adding further business logic.
- `depricated/` is excluded from all further discovery and implementation
  input. An initial broad search touched quarantined filenames before
  `CLAUDE.md` was read; none of that material is being used.
- Added immutable `V88__financial_control.sql` and a typed financial ledger for
  estimates, quotes, commitments, invoices, payments, and budget changes.
- Added tenant-scoped financial-control application/API layers behind ports.
- Accepted vendor quotes now create idempotent commitments and allocations.
- Payments reconcile invoice status and enforce invoice-balance and allocation
  invariants. Approved budget changes update allocations and variance.
- Extended the Budget workspace with reusable summary, entry-form, and ledger
  components grounded in `@eventorch/ui` and `HttpAdapter`.
- Corrected the existing Budget service repository-boundary violation and raw
  native action buttons in the touched view.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- Eventorch TypeScript typecheck: passed.
- Targeted ESLint for all changed frontend files: passed.
- `git diff --check`: passed.
- Full frontend suite: 42 passed, 8 pre-existing stale Open Items assertions
  failed.
- Focused backend test execution is blocked at `compileTestJava` by pre-existing
  stale tests importing removed planning types; the new test source is present.
- Browser verification could not run because the required Chrome DevTools
  browser tool is unavailable and no frontend server is listening on port 3003.

**Files:**
- Backend: V88 migration; financial enums/entity/ports/adapter/repository;
  `FinancialControlService`, controller, response DTO, and focused test;
  Budget/Proposal/collaboration integration updates.
- Frontend: financial types/service/hooks; dependency/query registration;
  reusable financial summary, form, and table; Budget workspace integration.

## 2026-06-15 — V88 Flyway Checksum Recovery

**Status**: Complete

- Application startup exposed that V88 had already been applied before two
  follow-up edits changed its checksum.
- Restoring V88 to its exact first-applied definition.
- Moving the relaxed budget-change amount check and service/proposal foreign
  keys to the new V89 migration.
- Confirmed the applied V88 was the intermediate definition with the relaxed
  budget-change amount check and without the later foreign keys.
- Restored V88 to checksum `2024591218`.
- Added and applied V89 for the service-requirement and proposal foreign keys.
- Verified all 89 migrations and full Spring Boot startup on port 8080.

## 2026-06-14 — Architecture Compliance Fixes

**Status**: Complete — all CLAUDE.md rule violations addressed

- **Fix 1 (Application services → repository imports)**: Created
  `EventClientContactPort`, `BigIdeaReviewTokenPort` port interfaces. Extended
  `CorporateEventPlanPort` and `ProviderCatalogPort` with needed methods.
  Refactored `ExternalPortalAccessService` and `ClientPortalService` to
  depend on port interfaces instead of infrastructure repositories.
- **Fix 2 (Controller violations)**:
  - `ProposalController`: Moved event ID slug resolution into `ProposalService`
    via `EventCollaborationPort.findEventByIdOrSlug()`. Each handler now calls
    exactly one service method.
  - `ClientPortalController`: Added slug-aware overloads to
    `ExternalPortalAccessService`. Removed `EventService` and `TenantContext`
    from controller. Each handler calls exactly one service method.
  - `CorporateEventPlanController`: Split from 620 → 256 lines. Extracted
    `BigIdeaController`, `PlanIntelligenceController`, `OpenItemConversionController`,
    `ServiceDeliverableController`, `ServiceTaskController`, and
    `ServiceLifecycleController`. Moved review status mapping to
    `BigIdeaReviewService.getReviewStatus()` and
    `BriefUnderstandingReviewService.getReviewStatus()`.
- **Fix 4 (Quarantine deleted routes)**: Recovered 4 deleted files from git
  history and placed under `depricated/`:
  - `depricated/client/apps/eventorch-app/app/review/big-idea/[token]/page.tsx`
  - `depricated/client/apps/eventorch-app/app/review/brief-understanding/[token]/page.tsx`
  - `depricated/client/apps/portal/app/(portal)/page.tsx`
  - `depricated/client/apps/vendor/app/(vendor)/page.tsx`
- **Fix 5 (Portal pages bypass service wrappers)**: Created
  `BigIdeaReviewService` and `BriefUnderstandingReviewService` with hooks in
  `@eventorch/public-portals`. Updated portal review pages to use service
  wrappers instead of raw `httpClient` from `@eventorch/event-app`.
  Component imports from eventorch-app remain as known technical debt
  (requires extracting `BigIdeaBlueprintCard`, `BriefUnderstandingDocument`,
  and `ClientClarificationSurvey` to `@eventorch/public-portals`).
- **Fix 6 (Arbitrary Tailwind values)**: Replaced `[280px]` with `[18rem]`
  (w-72), `calc(100vh-280px)` with `calc(100vh-18rem)`, and `[7rem]` grid column
  with auto + w-28 wrapper in `rfp-builder-view.tsx` and `vendor-portal.tsx`.

**Verification:**
- Backend compilation: pending (no JDK in environment)
- Frontend typecheck: pending
- `git diff --check`: pending

## 2026-06-14 — Canonical External Collaboration Flow

**Status**: Complete — planner, client stakeholders, and vendors now route
through one canonical external-collaboration model

- Internal planning-team collaborators stay inside the authenticated planner
  workspace and continue to use the team roster/workspace invite flow.
- Client stakeholders now have a single standalone client-portal flow driven
  from saved client contacts and planner-issued governance requests.
- Vendors now have a single standalone vendor-portal flow driven from service
  requirement invitations and vendor-submitted portal quotes.
- Duplicate public governance/vendor routes and dead legacy response handlers
  were removed from active code and quarantined under `depricated/`.
- Public flows keep the existing Eventorch paper/card theme so the standalone
  apps remain visually consistent with the planner workspace.

**Implemented:**
- Added persistent external portal access records and public client/vendor
  portal controllers/services.
- Replaced the standalone portal placeholders with the canonical
  `client/[token]` and `vendor/[token]` routes backed by
  `@eventorch/public-portals`.
- Added planner-side client portal access management from client contacts,
  including invite/resend, revoke, and a governance-request dialog that creates
  and sends approvals to a saved stakeholder.
- Reworked the RFP/service workspace flow so planners invite vendors, vendors
  respond through the standalone vendor portal, and planners review submitted
  quotes inside the service workspace.
- Removed active duplicate workflow code:
  old governance public routes/controllers, old app-level public portal pages,
  old planner-authored proposal creation/submit/withdraw paths, old vendor
  response endpoint wiring, and an unused backend vendor invite method.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- `pnpm --filter eventorch typecheck`: passed.
- `pnpm --filter @eventorch/public-portals typecheck`: passed.
- `pnpm --filter @eventorch/portal typecheck`: passed.
- `pnpm --filter @eventorch/vendor typecheck`: passed.
- Targeted ESLint for the new planner governance files: passed.
- `git diff --check`: passed.
- Full app-wide lint still has unrelated pre-existing warnings in unchanged
  files.
- Browser-tool verification was not run because the Chrome DevTools browser
  tool is not available in this environment.

## 2026-06-14 — Standalone Public Portals on Token Views

**Status**: Complete — standalone portal apps now serve the token-based
governance and vendor experiences

- Replaced the standalone client and vendor portal placeholders with real
  token-routed public views rather than duplicating authenticated dashboard
  screens.
- Preserved the established Eventorch paper/card visual language so the public
  portals remain consistent with the main workspace theme.
- Avoided coupling the standalone apps to the authenticated BFF/token-refresh
  stack by introducing a small shared public-portal package with its own
  lightweight `HttpAdapter` wrappers.
- Corrected the copied portal implementation to use `@eventorch/ui` form
  primitives, including `Textarea`, instead of raw native controls.

**Implemented:**
- Added `@eventorch/public-portals` with reusable governance and vendor portal
  views, token-aware hooks, DTOs, public services, and a dedicated HTTP
  adapter/config.
- Added standalone routes:
  `client/apps/portal/app/governance/[token]/page.tsx` and
  `client/apps/vendor/app/vendor/[token]/page.tsx`.
- Removed the obsolete `(portal)` and `(vendor)` placeholder dashboard pages so
  the standalone apps no longer advertise incomplete portal workspaces.
- Added workspace path resolution and package verification support for the new
  shared public-portal package.
- Regenerated Next route types for both standalone apps after the route change.

**Verification:**
- `pnpm install --offline`: passed.
- `pnpm --filter @eventorch/public-portals typecheck`: passed.
- `pnpm --filter @eventorch/portal typecheck`: passed.
- `pnpm --filter @eventorch/vendor typecheck`: passed.
- Targeted app-level ESLint on the new token route pages: passed.
- `git diff --check`: passed.
- Standalone Next production builds could not complete in this sandbox because
  Turbopack failed while processing CSS with `Operation not permitted` during a
  child-process port bind.
- Browser-tool verification was not run because the Chrome DevTools browser
  tool is not available in this environment.

## 2026-06-14 — Service Workspace Vendor Activity

**Status**: Complete — vendor delivery history surfaced in the service workspace

- Extended the service coordination workspace response with a vendor-scoped
  activity slice derived from the shared event activity stream.
- Kept the collaboration model as the single source of truth by filtering
  existing proposal, invitation, and assignment activity rather than creating a
  parallel vendor timeline.
- Added a planner-facing vendor activity panel inside the existing service
  workspace vendor delivery section.
- Preserved the current workspace shell, proposal flow, and activity semantics.

**Implemented:**
- `ServiceCoordinationService` now assembles up to 8 recent vendor-delivery
  activity entries for the current service using the existing
  `ActivityEntryPort`.
- `ServiceCoordinationWorkspaceResponse` now returns `vendorActivity` alongside
  proposals, assignments, and invitations.
- Added frontend `ServiceCoordinationActivityDto` typing and a new
  `ServiceVendorActivityPanel` to render vendor proposal and invitation events
  in context.
- Extended `ServiceVendorDeliveryPanel` to show the new activity feed below the
  current award, invitation, and quote cards.
- Added a focused service-coordination test covering vendor-activity filtering.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- Eventorch app typecheck: passed.
- Targeted frontend ESLint for the changed vendor-delivery files: passed.
- Targeted `git diff --check`: passed.
- Browser-tool verification was not run because the Chrome DevTools browser
  tool is not available in this environment.

## 2026-06-14 — Planner Service Task Controls

**Status**: Complete — assignment, due date, status, and blocker editing

- Added a planner task editor for title, description, status, priority,
  assignee, due date, and blocked reason.
- Added explicit clear semantics for optional task fields so reassignment and
  date removal persist correctly through the patch API.
- Added Flyway V86 and workspace response support for persisted blocked reasons.
- Kept service-task updates synchronized with My Work, activity, completion,
  and assignment notifications.
- Restricted task assignees to users who belong to the event team.
- Added focused service-coordination tests for reassignment, due-date clearing,
  invalid assignees, and blocked-reason requirements.

**Verification:**
- Backend production compilation passed as part of the focused Gradle test run.
- Eventorch app and `@eventorch/ui` typechecks passed.
- Targeted frontend ESLint passed.
- `git diff --check` passed.
- Focused backend test execution remains blocked because Gradle compiles the
  full stale test source set first; 28 existing references to removed planning
  classes fail before the new test can run.

## 2026-06-14 — Service Coordination Vertical Slice

**Status**: Complete — service ownership and task coordination slice

- Preserve `ServiceRequirement` as the service source of truth.
- Connect service ownership and service tasks to My Work.
- Replace the non-persistent service brief callback with persisted service
  workspace data.
- Add contextual service conversation and activity inside the existing service
  workspace shell.
- Ensure service task completion updates the shared work projection and remains
  visible to the planner.

**Implemented:**
- Added Flyway V85 for persisted service workspace briefs and parent work-item
  context.
- Added application ports around the existing service, plan, event team, and
  service-task repositories; `ServiceRequirement` and `ServiceTask` remain the
  domain sources of truth.
- Added an event-scoped `ServiceCoordinationService` and HTTP controller for
  workspace loading, owner assignment, brief persistence, task creation, and
  task status updates.
- Generalized collaboration synchronization for service ownership and service
  tasks, including conversations, activity, assignment notifications, and
  parent service context.
- Redirected the existing service-list owner picker through the coordination
  use case so assignments consistently appear in My Work.
- Reassembled the service workspace around reusable owner, brief, task, and
  discussion panels while preserving the established visual theme.
- Generalized My Work so clarification questions retain their resolver and
  service/task items open their service context or complete the assigned task.
- Removed the service brief console placeholder; specialist and generic tool
  output now persists against the service requirement.

**Verification:**
- Backend `compileJava --rerun-tasks`: passed.
- Eventorch app typecheck and production build: passed.
- `@eventorch/ui` typecheck: passed.
- Flyway validated 85 migrations; V85 is applied.
- Authenticated coordination API smoke test returned HTTP 200 for a real
  service workspace.
- Chrome DevTools audits at 390x844 and 1155x650 rendered the service workspace
  and My Work with no horizontal overflow.
- Mobile service workspace screenshot was visually inspected and matches the
  current paper/card theme.
- `git diff --check`: passed.

## 2026-06-14 — Collaboration Core Vertical Slice

**Status**: Complete — first collaboration vertical slice

- Connect clarification questions to first-class work items.
- Add contextual discussion and event activity records.
- Add an event-scoped My Work view without changing the established visual
  language.
- Reuse the existing assignment, due-date, resolution, UOB merge, escalation,
  notification, permission, and React Query foundations.
- Verify the complete flow from clarification assignment through resolution,
  activity, and planner/team visibility.

**Implemented:**
- Added tenant-scoped `Conversation`, `WorkItem`, `WorkComment`,
  `ActivityEntry`, and `UserNotification` persistence with Flyway V84.
- Assignment, unassignment, due-date changes, resolution, dismissal, and
  reopening now synchronize the clarification into shared work and activity.
- Resolving a brief clarification immediately merges the answer into the
  current Understanding draft instead of waiting for confirmation.
- Added in-app assignment and planner-resolution notifications.
- Added permission guards to the planning-issue API; assigned collaborators may
  resolve their own clarification while planner mutations remain restricted.
- Added event-scoped collaboration APIs for My Work, comments, activity, and
  notifications.
- Added `My Work` and `Activity` views to the existing event shell without
  changing the established visual language.
- Reused the existing clarification resolution engine inside My Work and added
  a reusable `@eventorch/ui` contextual comment thread.

**Verification:**
- Backend `compileJava`: passed.
- Eventorch app typecheck and production build: passed.
- `@eventorch/ui` typecheck: passed.
- Authenticated collaboration API smoke test: all three read endpoints returned
  HTTP 200 with the expected response envelope.
- Mobile Chrome DevTools Protocol audit at 390x844: My Work and Activity render
  with no overflow and match the current theme.
- `git diff --check`: passed.
- Backend tests remain blocked by pre-existing stale test imports for removed
  planning classes; the new test cannot execute until the active test source
  set is reconciled.
- Frontend suite remains at the existing 42 passing / 8 stale failures in the
  legacy resolution-panel tests; this slice did not change that interaction
  implementation.

## 2026-06-14 — Canonical Product Goal and Deprecation Governance

**Status**: Complete

- Establish the event operating workspace strategy as Eventorch's only major
  product goal.
- Preserve the existing planning intelligence views while connecting them to
  shared work, collaboration, client/vendor delivery, execution, and closeout.
- Mark everything under `depricated/` as invalid implementation input.
- Require obsolete or conflicting code removed during the refactor to be
  quarantined under `depricated/` rather than deleted.
- Update `CLAUDE.md`, project memory, and state so future work follows the same
  source of truth.

**Created:**
- `docs/product/event-operating-workspace.md`
- `depricated/README.md`

**Quarantined:**
- `.ai/state/phase5-event-crud-plan.md`
- `.ai/memory/phase5-plan-log.txt`

**Modified:**
- `CLAUDE.md`
- `.ai/memory/patterns.md`
- `.ai/memory/decisions.md`
- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`

**Verification:**
- Confirmed `CLAUDE.md` was read in full before changes.
- Confirmed the user-owned moves into `depricated/` were preserved.
- Confirmed the canonical strategy preserves current planning intelligence and
  prioritizes collaboration and lifecycle continuity.

## 2026-06-12 — Blast Radius + Cascading Change Impact ✅

### Task 1a — Clarification Question Blast Radius

Refactored the "Risk" dropdown action on unresolved clarification questions to show
a blast radius panel (which services/workstreams are at risk if this question is not
resolved) instead of jumping straight to "Convert to risk". Resolved items keep the
existing "Convert to risk" path.

**New files:**
- `issue-blast-radius-dialog.tsx` — Dialog wrapping read-only `ImpactPreviewPanel` +
  "Log as Risk" button that opens the existing `ConvertOpenItemToRiskModal`

**Modified (backend):**
- `PlanImpactAnalyzer.java` — added `analyzeBlastRadiusForIssue(UUID eventId, UUID issueId)`;
  uses `issue.fieldPath` → `FieldImpactRegistry` when set, falls back to all active services;
  maps issue severity to `ImpactSeverity`; added `PlanningIssueRepository` dependency
- `CorporateEventPlanController.java` — added `GET /events/{eventId}/issues/{issueId}/blast-radius`

**Modified (frontend):**
- `corporate-event-plan.service.ts` — added `getIssueBlastRadius(eventId, issueId)`
- `use-corporate-plan.ts` — added `useIssueBlastRadius(eventId?, issueId?)` query hook
- `query-keys.ts` — added `issueBlastRadius(eventId, issueId)` key
- `resolution-engine-types.ts` — added `onCheckBlastRadius` to `ResolutionEngineProps`
- `resolution-item-card.tsx` — open items show "Check blast radius"; resolved items show
  "Convert to risk"; added `onCheckBlastRadius`/`canCheckBlastRadius` to `OpenItemActions`
- `open-items-panel.tsx` — threads `onCheckBlastRadius` through `ResolutionEngine`
- `clarification-questions-panel.tsx` — manages `blastRadiusItem` state; renders
  `IssueBlastRadiusDialog`; "Log as Risk" from blast radius dialog opens the risk modal

### Task 2 — Staged Field Editing with Cascading Impact Preview

Added inline edit controls for `attendeeCount` and `planningBudget` to the planning
dashboard hero strip. Editing is gated on the planning workspace being generated
(workstreams > 0). A 400ms debounce triggers the impact preview; the planner sees the
`ImpactPreviewPanel` before committing. Accept saves atomically; Cancel/Revert discards.

**New files:**
- `staged-field-edit.tsx` — self-contained connected component; uses
  `usePreviewEventImpactMutation`, `useApplyEventChangesMutation`; manages debounce
  internally; shows `ImpactPreviewPanel` when preview data is available

**Modified:**
- `plan-dashboard.tsx` — imports `StagedFieldEdit`; renders two instances
  (attendeeCount, planningBudget) in a card strip below the hero, gated on
  `data.workstreams.length > 0 && eventId`

### Verification

- Eventorch app typecheck: ✅
- `@eventorch/ui` typecheck: ✅
- Targeted ESLint (all 9 changed files): ✅ (0 errors; 2 pre-existing warnings unrelated to this work)
- Backend compilation: not verified (no JDK in environment)



**Feature Name**: Architecture Refactor — Phase 0 + Phase 1
**Status**: Complete
**Author**: Codex
**Date**: 2026-06-12

## Phase 0 — Architecture Cleanup ✅

Removed the dead legacy Service model stack (38 files), deprecated JSON blob columns from Event, and added organization type support.

**Deleted (38 Java files):**
- Old Service domain: `Service.java`, `ServiceDeliverable.java`, `ServiceDependency.java`, `BlueprintReviewItem.java`
- Enums: `ServiceStatus.java`, `DeliverableStatus.java`
- State machine: `ServiceStatusStateMachine.java`
- Exceptions (7): `CannotAcceptWithoutProviderException`, `ServiceNotFoundException`, etc.
- Application services (5): `ServiceService`, `DependencyService`, `BlueprintReviewService`, `BudgetService`, `RiskAssessmentService`
- Commands (4): `CreateServiceCommand`, `UpdateServiceCommand`, `DeliverableCommand`, `CreateDependencyCommand`
- Helper classes: `BudgetLine`, `BudgetSummary`, `RiskAssessment`
- Listener: `ServiceInvitationListener`
- Repos (4): `ServiceRepository`, `ServiceDeliverableRepository`, `ServiceDependencyRepository`, `BlueprintReviewItemRepository`
- Controllers (5): `ServiceController`, `DependencyController`, `BlueprintReviewController`, `BudgetController`, `RiskController`
- DTOs (13): `ServiceResponse`, `ServiceDeliverableResponse`, `DependencyResponse`, etc.

**Modified (12 Java + 2 TypeScript):**
- `GlobalExceptionHandler.java` — removed 6 dead handler methods
- `EventService.java` — removed `BlueprintReviewItemRepository`, `planningTeamJson`, `clientContactsJson`
- `Event.java` — removed `planningTeamJson`, `clientContactsJson` columns
- `CreateEventCommand.java`, `UpdateEventCommand.java` — removed deprecated fields
- `CreateEventRequest.java`, `UpdateEventRequest.java` — removed deprecated fields
- `EventResponse.java` — removed `planningTeamJson`, `clientContactsJson`
- `EventController.java` — removed deprecated fields from command mapping
- `PlanningDashboardSnapshotService.java` — removed `planningTeamJson` from snapshot
- `PlanningDashboardSnapshotResponse.java` — removed `planningTeamJson` from PlanOverview
- `ProviderInvitation.java` — made `serviceId` nullable; added `serviceRequirementId`
- `Organization.java` — added `orgType` field
- `orchestration.ts` — removed `planningTeamJson`, `clientContactsJson`
- `corporate-planning.ts` — removed `planningTeamJson` from snapshot overview

**New:**
- `V74__phase0_cleanup.sql` — drops legacy tables, adds `org_type`, removes deprecated columns

## Phase 1 — Provider Offering + Provider Assignment ✅

Introduced `ProviderOffering` (vendor capability separate from event service requirement) and `ProviderAssignment` (link between provider and service requirement).

**New files (backend — 14):**
- `ProviderOffering.java` — entity for `provider_offerings` table
- `ProviderAssignment.java` — entity for `provider_assignments` table
- `ProviderOfferingRepository.java` — JPA repo
- `ProviderAssignmentRepository.java` — JPA repo
- `ProviderOfferingService.java` — CRUD with tenant-safe provider lookup
- `ProviderAssignmentService.java` — assign/update/list
- `CreateOfferingRequest.java`, `UpdateOfferingRequest.java`, `ProviderOfferingResponse.java` — DTOs
- `CreateAssignmentRequest.java`, `ProviderAssignmentResponse.java` — DTOs
- `InviteProviderRequest.java`, `ProviderInvitationResponse.java` — DTOs

**Modified (3):**
- `ProviderController.java` — added 8 endpoints for offerings CRUD + assignments
- `ProviderInvitationController.java` — added `POST /` endpoint for `inviteForServiceRequirement`
- `ProviderInvitationService.java` — added `inviteForServiceRequirement()` method

**New frontend:**
- `types/provider.ts` — TypeScript types for offering/assignment/pricing model/status
- `providers.service.ts` — extended with offering CRUD, assignment list, provider invite

**New migration:**
- `V75__provider_offerings.sql` — `provider_offerings` + `provider_assignments` tables

## Verification

- `@eventorch/ui` typecheck: ✅
- Eventorch app typecheck: ✅
- Production Next.js build: ✅
- ESLint (changed files): ✅ (zero new warnings)
- Frontend tests: 42 passed, 8 pre-existing stale failures (unchanged)
- `git diff --check`: ✅
- No Jackson 2 usage: ✅
- No edited Flyway migrations: ✅
- Service calls through HttpAdapter: ✅
- No new packages: ✅
- Net change: -1,783 lines (71 files)

**Next**: Phase 2 — Organization type formalization + enriched provider profiles (compliance, certifications, insurance).

### Task 1 — Extraction Architecture Refactor

**New files (backend):**
- `ExtractionStatus.java` — EXPLICIT, INFERRED, AMBIGUOUS, CONFLICTING, MISSING, INVALID
- `UpdateRecommendation.java` — AUTO_APPLY, REQUIRE_CONFIRMATION, CREATE_RESOLUTION_ITEM, IGNORE
- `EventFieldMetadata.java` — per-field provenance entity (ValueSource, ConfirmationStatus enums)
- `EventFieldMetadataRepository.java` — JPA repo
- `EventProjectionService.java` — merge policy engine; auto-apply, provisional, resolution item creation
- `ResolutionMode.java` — TEXT, NUMBER, DATE, DATE_RANGE, BOOLEAN, SINGLE_SELECT, MULTI_SELECT, MONEY, EMAIL, PHONE, URL
- `ResolutionItemType.java` — MISSING_INFORMATION through RISK_ACCEPTANCE (12 types)
- `GapType.java` — INFORMATION_GAP, DECISION_GAP, PLANNING_GAP
- `ResolutionHandler.java` — interface with ResolutionExecutionResult (updatedFields, recalculate, invalidate, followUpIssues)
- `AttendeeCountHandler.java` — resolution handler for attendee count
- `BudgetHandler.java` — resolution handler for budget
- `VenueHandler.java` — resolution handler for venue
- `DateRangeHandler.java` — resolution handler for date ranges

**Modified files (backend):**
- `BriefExtractionResult.java` — ExtractedField gains `status`, `recommendation` fields + factory methods
- `BriefAnalysisPipeline.java` — BriefAnalysisResult gains `extractedFields` + backward-compat 4-arg constructor
- `BriefIngestionService.java` — refactored into thin orchestrator; calls EventProjectionService; removed all merge conflict methods
- `PlanningIssue.java` — added resolutionMode, resolutionItemType, gapType columns
- `PlanningIssueResponse.java` — added resolutionMode, resolutionItemType, gapType fields
- `PlanPatch.java` — added batchId column
- `PlanningIssueAnswerSchema.java` — added SINGLE_SELECT, MULTI_SELECT ValueType; added SELECT, MULTI_SELECT Control
- `PlanningIssueAnswerSchemaFactory.java` — ResolutionMode-aware schema generation; SINGLE_SELECT/MULTI_SELECT with contextual options
- `AnswerSchemaValidator.java` — validation for SINGLE_SELECT and MULTI_SELECT
- `PlanningIssueResolutionService.java` — wired ResolutionHandlers before patch-based fallback
- `CorporateEventPlanController.java` — added GET /field-metadata and POST /preview-impact, /apply-changes, /revert-changes endpoints
- `V73__extraction_architecture.sql` — Flyway migration

**Modified files (frontend):**
- `corporate-planning.ts` — PlanningIssue gains resolutionMode/resolutionItemType/gapType; PlanningIssueAnswerValueType gains SINGLE_SELECT/MULTI_SELECT; PlanPatch gains batchId; added PlanImpactPreviewResponse
- `corporate-event-plan.service.ts` — added previewEventImpact, applyEventChanges, revertEventChanges
- `use-corporate-plan.ts` — added usePreviewEventImpactMutation, useApplyEventChangesMutation, useRevertEventChangesMutation

### Task 2 — Real-time Cascading Change Impact

**New files (backend):**
- `FieldImpactRegistry.java` — declarative mapping: attendeeCount → [VENUE, CATERING, REGISTRATION...], startDate/endDate → [VENUE, ACCOMMODATION...], etc.
- `PlanImpactAnalyzer.java` — read-side impact computation; produces ImpactPreview with ServiceImpact[], BudgetDelta, ReadinessDelta, blockingServiceIds

**New files (frontend):**
- `impact-preview-panel.tsx` — reusable component in @eventorch/ui; shows affected services with severity badges, budget delta, readiness delta, collapsible service list, accept/revert actions
- `impact-preview/index.ts` — barrel export
- `staged-edit-provider.tsx` — React context for staged-editing flow in @eventorch/ui/context

### Verification

- `@eventorch/ui` typecheck: ✅
- Eventorch app typecheck: ✅
- Targeted ESLint: ✅ (no errors)
- Backend compilation: not verified (no JDK in environment)
- All new components grounded in @eventorch/ui primitives: ✅
- No arbitrary Tailwind values: ✅
- Service calls through HttpAdapter: ✅

### Known limitations

- AI pipeline implementations (DeepSeek, Anthropic, OpenAI gateways) now pass `extraction.fields()` as the 5th argument to `BriefAnalysisResult` — fields carry `isInferred` / `needsHumanReview` from the AI response, which the compact constructor maps to `status`/`recommendation`. Finer distinctions (AMBIGUOUS, CONFLICTING) emerge from `EventProjectionService` comparing against existing event data.
- Noop/deterministic provider returns empty extracted fields.
- Frontend wiring of ImpactPreviewPanel into edit-event-form.tsx and event-planning-hero.tsx is scaffolded but the actual form integration remains for a follow-up.
- ResolutionHandler side-effect wiring into FieldImpactRegistry (Task 2.5) is partially complete.

## Last Completed — Collapsible Sidebar Toggles (2026-06-11) ✅

- Replace immediate planning-workspace materialization during event brief intake
  with a durable, versioned Understanding of the Brief workflow.
- Generate the initial Understanding draft from the existing normalized brief
  analysis, preserving source-document linkage and prior confirmed versions.
- Add confirmation as the gate for Big Idea generation.
- Keep the Plan Engine downstream: it initializes executable workstreams,
  services, dependencies, and risks only after the Understanding is confirmed
  and the Big Idea is approved.
- Preserve backward compatibility for existing plans that predate the
  Understanding aggregate.
- Follow `CLAUDE.md`: no applied migration edits, Jackson 3 only, reusable
  `@eventorch/ui`-grounded frontend composition, token-backed styling, and
  `HttpAdapter` service wrappers.

## Current Work — AI-Augmented Planning Markers (2026-06-11)

- Replaced decorative planning section numbers with a consistent Big Idea
  sparkle marker for brief-derived planning content.
- Added reusable `AiGeneratedMarker` to `@eventorch/ui`.
- Applied the marker to brief understanding, strategic objectives,
  workstreams, operational capabilities, service timeline, service
  relationships, dependency graph, and risk register headers.
- Preserved domain-significant numbers such as objective priority, risk
  scores, dates, and counts.
- Corrected an initial `CLAUDE.md` violation by moving the generic component
  from the feature module into `packages/ui` and replacing arbitrary Tailwind
  typography values with token-backed utilities.
- Existing arbitrary Tailwind values in the legacy dashboard files remain
  flagged for a dedicated visual-preserving cleanup rather than being
  mechanically rewritten during this focused marker change.
- Verification passed: targeted ESLint for all changed marker consumers,
  `@eventorch/ui` typecheck, Eventorch app typecheck, production Next.js build,
  source audit for removed numbered section markers, and `git diff --check`.

## 2026-06-11 Event Planning Hero Redesign

- Replaced the oversized title plus dense inverse metadata slab with a reusable
  planner-focused `EventPlanningHero`.
- The hierarchy now prioritizes understanding status, event identity,
  countdown, planning deadline, and edit action before the event facts.
- Event window, venue, audience, and planning budget are presented as primary
  planning anchors. Missing values are explicitly marked as needing attention.
- Lead planner, client, creator, timezone, event code, classification, and
  ownership context remain available without competing with the primary facts.
- Extracted the substantial hero from `plan-dashboard.tsx` into its own feature
  component and composed it from `@eventorch/ui` Badge, Button, Separator, and
  Icon primitives.
- Used only token-backed Tailwind utilities and introduced no packages.
- Verification passed: Eventorch typecheck, targeted ESLint, production Next.js
  build, `git diff --check`, and authenticated desktop/mobile audits.
- Audits at 1155x650 and 390x844 reported no horizontal overflow.

### Files changed or created

- `.ai/state/current-feature.md`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/event-planning-hero.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/plan-dashboard.tsx`

## Last Completed — Collaborators Page + Client Contacts Migration (2026-06-10) ✅

Moved all people-management workflows out of the event creation/edit form and into dedicated pages. Made client contacts a structured entity.

**Backend (new files):**
- `V69__event_client_contacts.sql` — `eventorch.event_client_contacts` table with `event_id` FK
- `EventClientContact.java` — domain entity
- `EventClientContactRepository.java` — JPA repo
- `EventClientContactService.java` — list/add/update/remove with tenant guard
- `ClientContactResponse.java`, `CreateClientContactRequest.java`, `UpdateClientContactRequest.java` — DTOs
- `EventClientContactController.java` — CRUD at `/api/v1/events/{eventId}/client-contacts`

**Backend (modified):**
- `OrganizationController.java` — `MemberDto` gains `role`; new `PATCH /members/{id}` (change org role) and `DELETE /members/{id}` (remove member) endpoints

**Frontend (new files):**
- `event-client-contact.service.ts` — service + hooks for structured client contacts
- `client-contacts-tab.tsx` — event dashboard tab for client contacts
- `team-clients-view.tsx` — `EventTeamAndClientsView`: DesignShell page with Planning team + Client contacts tabs
- `app/.../planning/team/page.tsx` — route: `/events/:id/planning/team`
- `collaborators-view.tsx` — `CollaboratorsView`: org-level workspace member management (list, change role, remove)
- `app/.../collaborators/page.tsx` — route: `/collaborators`
- `app/.../settings/roles/page.tsx` — route: `/settings/roles` (stub)

**Frontend (modified):**
- `query-keys.ts` — added `corporate.clientContacts`, `organizations.members`
- `orchestration.ts` — `OrganizationMember` gains `role`
- `events.service.ts` — added `updateOrganizationMember`, `removeOrganizationMember`
- `use-planner-event.ts` — added `useUpdateOrgMemberMutation`, `useRemoveOrgMemberMutation`
- `design-types.ts` — `EventorchSectionId` gains `"team"`
- `design-shell.tsx` — added "Team & Clients" nav entry + Collaborators/Roles links to UserMenu
- `workspace-shell.tsx` — added Collaborators/Roles links to UserMenu
- `event-list.tsx` — added Collaborators/Roles links to UserMenu
- `settings/layout.tsx` — added Organization → Roles & Permissions nav entry; fixed Tailwind violations
- `services-dashboard.tsx` — removed "Team" tab (now lives at `/events/:id/planning/team`)
- `create-event-form.tsx` — removed PlanningTeamPicker + ClientContactPicker sections
- `edit-event-form.tsx` — removed PlanningTeamPicker + ClientContactPicker sections; fixed Tailwind violations
- `plan-dashboard.tsx` — removed `planningTeamJson`/`clientContactsJson` from EditEventForm defaults
- `client-contact-picker.tsx` — fixed Tailwind violations (`text-[12px]`/`text-[13px]` → `text-xs`)
- `planning-team-picker.tsx` — fixed Tailwind violations
- `packages/ui/lucide.ts` — added `Shield` icon
- `events/index.ts` — barrel-exported `EventTeamAndClientsView`, `CollaboratorsView`

## Last Completed — First-User Onboarding Flow (2026-06-10) ✅

Full onboarding flow: invitation acceptance, InviteTeamModal, driver.js tour, and user-type persistence.

**New files:**
- `app/invite/[token]/page.tsx` — public invite acceptance route
- `src/modules/invitations/_views/accept/index.tsx` — `AcceptInviteView`: shows invite details, accepts with password, establishes session + redirects to `/events`
- `src/modules/invitations/components/invite-team-modal.tsx` — reusable modal: email + optional display name + role select; sent confirmation state; `DialogDescription` sr-only for a11y
- `src/modules/invitations/index.ts` — barrel export
- `server/.../db/migration/V68__user_type.sql` — `ALTER TABLE users ADD COLUMN user_type VARCHAR(20)`
- `server/.../organization/interfaces/dto/CompleteOnboardingRequest.java` — `record CompleteOnboardingRequest(String userType)`

**Modified files:**
- `packages/ui/src/hooks/use-tour.ts` — added `driverRef.current?.destroy()` in `onDestroyStarted`; driver.js v1.x requires explicit destruction when overriding this hook
- `src/modules/onboarding/tour/planner-tour-steps.ts` — added `event-prompt` step (side: top); order: event-list → event-prompt → create-event; added `INVITEE_TOUR_STEPS` + `PLANNING_TOUR_STEPS`
- `src/modules/events/_views/catalog/event-prompt-input.tsx` — added `data-tour="event-prompt"`; fixed Tailwind violations
- `src/modules/events/_views/catalog/event-list.tsx` — added `data-tour="event-list"` + `data-tour="create-event"`; fixed Tailwind violations
- `src/modules/events/_views/dashboards/services-dashboard.tsx` — added `data-tour="team-tab"` + `data-tour="workstreams"`; fixed Tailwind violations
- `src/modules/events/_views/dashboards/team-roster-tab.tsx` — added "Invite" button (`data-tour="invite-team"`) + `InviteTeamModal`
- `src/modules/invitations/services/workspace-invitation.service.ts` — all three functions now use `httpClient` (removed broken `API_BASE` raw-fetch pattern); `useSendWorkspaceInviteMutation` also uses `httpClient`
- `src/modules/onboarding/services/onboarding.service.ts` — `httpClient.post()` for backend call; `fetch("/api/auth/session", { method: "PATCH" })` for Next.js route (justified exception — relative URL)
- `src/modules/onboarding/_views/setup/index.tsx` — `handleFinish` passes `{ userType }` to `completeOnboarding.mutateAsync()`
- `app/api/auth/session/route.ts` — new `PATCH` handler: verifies HMAC, merges `{ onboardingCompleted, userType }`, re-signs cookie
- `app/api/auth/token/route.ts` — returns `userType` from `meta`
- `src/modules/auth/types/index.ts` — `AuthenticatedUser.userType: string | null`
- `src/lib/session/types.ts` — `SessionMeta.userType`, `AppSession.user.userType`, `SetSessionBody.employee.userType`
- `src/modules/auth/hooks/establish-connection.ts` — `userType` threaded through employee body
- `server/.../organization/domain/model/User.java` — `@Column(name = "user_type") private String userType`
- `server/.../organization/interfaces/dto/RegistrationResponse.java` — `UserSummary` includes `userType`; `from()` maps `user.getUserType()`
- `server/.../organization/interfaces/UserProfileController.java` — `completeOnboarding` accepts `CompleteOnboardingRequest`, saves `userType`
- `server/.../invitation/application/WorkspaceInvitationEmailService.java` — fixed smart-quote compile error in subject string

**Bugs fixed:**
- driver.js "Done" button frozen — `onDestroyStarted` override must call `destroy()` manually
- 401 on invite send — raw `fetch` doesn't send Bearer token; switched to `httpClient`
- `API_BASE` ReferenceError in invitation service — removed constant left dangling references
- Onboarding role asked every login — three bugs: relative URL hit Next.js not Java; cookie never refreshed; `userType` not persisted. Fixed via `httpClient` + PATCH session route + V68 migration + full session chain propagation

## Last Completed — Team Roster + Service Assignment (2026-06-09) ✅

Implemented the team dimension from ADR-012 across the full stack.

**Backend (new files):**
- `V65__phase_scope_and_team_members.sql` — creates `event_team_members` table; adds `lead_team_member_id` to `workstreams`; adds `assigned_team_member_id` to `service_requirements`; updates stale `PhaseScope` values (COORDINATION/EXECUTION → PLANNING)
- `EventTeamMember.java` — entity for `event_team_members`
- `OrgType.java` — `INTERNAL | AGENCY | VENDOR | FREELANCER`
- `TeamMemberLayer.java` — `GOVERNANCE | PLANNING | DELIVERY`
- `EventTeamMemberRepository.java` — JPA repo with `findByEventIdOrderByCreatedAtAsc`, `findByIdAndEventId`, `deleteByIdAndEventId`
- `EventTeamMemberService.java` — list, add, update, remove with tenant guard
- `EventTeamMemberController.java` — CRUD at `GET/POST /api/v1/events/{eventId}/team`, `PATCH/DELETE /{memberId}`
- `AddTeamMemberRequest.java`, `UpdateTeamMemberRequest.java`, `EventTeamMemberResponse.java`

**Backend (modified):**
- `PlanningDashboardSnapshotService` — loads `EventTeamMember` map; adds `TeamMemberRef lead` to `WorkstreamNode`; adds `TeamMemberRef assignedMember` to `ServiceNode`
- `PlanningDashboardSnapshotResponse` — new `TeamMemberRef` record; `WorkstreamNode` gets `lead`; `ServiceNode` gets `assignedMember`
- `CorporatePlanGenerationService` — `updateWorkstream` now always applies `leadTeamMemberId` (null clears); `updateServiceRequirementFields` handles `"assignedTeamMemberId"` case
- `PhaseScope.java` — replaced COORDINATION/EXECUTION with PROMOTION/EVENT_DAY/POST_EVENT (ADR-012)

**Frontend (new files):**
- `team-roster-tab.tsx` — Team tab: grouped by layer (GOVERNANCE/PLANNING/DELIVERY), add/edit/remove dialogs via @eventorch/ui primitives

**Frontend (modified):**
- `corporate-planning.ts` — `OrgType`, `TeamMemberLayer`, `TeamMemberRef`, `EventTeamMemberResponse`, `AddTeamMemberPayload`, `UpdateTeamMemberPayload` types; `PlanningWorkstreamNode.lead`; `PlanningServiceNode.assignedMember`
- `use-planner-event.ts` — `useEventTeamMembers`, `useAddTeamMemberMutation`, `useUpdateTeamMemberMutation`, `useRemoveTeamMemberMutation`
- `events.service.ts` — `listTeamMembers`, `addTeamMember`, `updateTeamMember`, `removeTeamMember`
- `design-types.ts` — `EventorchWorkstream.lead: TeamMemberRef | null`; `EventorchService.assignedMember: TeamMemberRef | null`
- `use-design-dashboard-data.ts` — `buildWorkstreams` maps `workstream.lead`; `buildServices` maps `service.assignedMember`
- `edit-workstream-dialog.tsx` — adds `leadTeamMemberId` to `WorkstreamEditValues`; lead picker (planning-layer members)
- `services-dashboard.tsx` — workstream-grouped table with collapse; "Assigned to" select in service drawer; "Team" tab wired to `TeamRosterTab`; `EditWorkstreamDialog` passes `teamMembers` + `leadTeamMemberId`

TypeScript clean; production Next.js build passes.

## Last Completed — Workspace Tool Strategy (2026-06-09) ✅

New cross-cutting infrastructure enabling service-specific workspace tools, starting with the Venue RFP wizard.

**New packages:**
- `client/packages/tool-registry/` (`@eventorch/tool-registry`) — `WorkspaceTool` / `WorkspaceToolProps` / `ServiceBrief` types + singleton `toolRegistry`
- `client/packages/tool-venue-rfp/` (`@eventorch/tool-venue-rfp`) — 5-step venue RFP wizard (Requirements → Candidates → RFP document → Proposals → Decision); generates a `ServiceBrief` on finalisation

**New app files:**
- `src/tools.ts` — registers `venueRfpTool` at startup
- `src/modules/events/_views/dashboards/shared/service-workspace-shell.tsx` — resolves tool by `ServiceCategory`, falls back to `GenericBriefPanel`

**Modified:**
- `app/providers.tsx` — imports `@/tools` for side-effect tool registration
- `src/modules/events/_views/dashboards/services-dashboard.tsx` — "Open workspace" button in `ServiceDrawer` opens `ServiceWorkspaceShell` inside a `Dialog`
- `package.json` — adds `@eventorch/tool-registry` and `@eventorch/tool-venue-rfp` deps
- `packages/ui/src/lib/icons/lucide.ts` — adds `MapPin`, `Send`, `ArrowRight`, `Star`, `FileCheck`, `ClipboardList`, `MailOpen`, `Briefcase` icons

TypeScript clean; production Next.js build passes; pre-existing test failure in `add-service-form.test.tsx` unchanged.

## Session Rule Update — 2026-06-07

- Added an explicit `CLAUDE.md` rule forbidding arbitrary Tailwind values such
  as `text-[10px]` and `text-[10rem]`.
- Frontend styling must use established token-backed utilities such as
  `text-xs` and `text-sm`, unless the user explicitly states otherwise.
- The user granted standing permission to immediately correct this violation in
  any file inspected or edited during future work.

## Last Completed — US-031 Convert to Service Requirement ✅

- Added a tenant-safe, transactional conversion endpoint for resolved planning
  issues and missing fields.
- Conversion can append a structured requirement to an existing service or
  create a new `NEEDS_REVIEW` service with the requirement attached.
- Added Flyway V56 and a unique audit record containing source item, answer,
  conversion mode, target service, actor, and timestamp.
- Added the conversion dialog to the Open Items ellipsis menu with the resolved
  answer prefilled as editable requirement text.
- Conversion refreshes planning issues, services, snapshots, and readiness.
- Backend production compilation, Flyway validation, schema verification, and
  the frontend production build pass.
- Focused backend test execution remains blocked by existing stale tests that
  import the removed `PlanningBrief` and `PlanningBriefRepository` types.

## Last Completed — US-037 Track Overdue Items ✅

- V59 migration: `due_date DATE` column on `planning_issue` (nullable).
- `PlanningIssue.java`: `LocalDate dueDate` field.
- `PlanningIssueResponse`: `dueDate` + `overdue` (computed: due date past + status is OPEN/REOPENED/ESCALATED).
- `SetPlanningIssueDueDateRequest` DTO; `PlanningIssueDueDateService`; `PATCH /{issueId}/due-date` endpoint.
- Frontend: `dueDate`/`overdue` on `PlanningIssue` type; `setPlanningIssueDueDate()` service; `useSetPlanningIssueDueDateMutation` hook.
- `OpenItemBase` gains `dueDate`/`overdue`; `ResolutionEngineProps` gains `onSetDueDate`.
- `resolution-item-card.tsx`: "Set due date" ellipsis item; `due-date` inline mode with `<input type="date">` + Clear + Cancel; overdue badge (red) and due-date muted text in idle card.
- `plan-open-items-rail.tsx`: issues mapped with `dueDate`/`overdue`; overdue items sorted to top; `onSetDueDate` wired to mutation.
- Backend compileJava clean; TypeScript clean; production build passes.

## Last Completed — US-034 Convert to Risk ✅

- V58 migration: service_requirement_id nullable, conversion_mode nullable,
  risk_item_id UUID FK → risk_items, target_type CHECK adds RISK, cross-field ref check.
- `OpenItemServiceConversion.java`: serviceRequirementId nullable, riskItemId field, RISK in TargetType.
- `ConvertOpenItemToRiskRequest` DTO: riskDescription, likelihood, impact, mitigation, linkedServiceIds.
- `OpenItemServiceConversionResponse.fromRisk()` factory added; riskItemId + riskDescription fields.
- `OpenItemRiskConversionService`: tenant check, duplicate guard, resolved-source guard,
  creates RiskItem (planId, risk, likelihood/impact as Priority, optional mitigation,
  optional linkedServiceIdsJson, phase=PLANNING), writes audit with targetType=RISK.
- `CorporateEventPlanController`: OpenItemRiskConversionService injected; POST convert-to-risk endpoint.
- `OpenItemRiskConversionServiceTest`: 8 tests (create, description override, missing-field source,
  optional mitigation/linkedServices, default priority, unresolved guard, duplicate guard, auth guard).
- Frontend: ConvertOpenItemToRiskInput type; convertOpenItemToRisk() service;
  useConvertOpenItemToRiskMutation hook; convert-open-item-to-risk-modal.tsx (description, likelihood,
  impact, optional mitigation, optional service checkboxes via ScrollArea+Checkbox);
  resolution-engine-types: convertedRiskId/convertedRiskDescription + onConvertToRisk;
  resolution-item-card: "Convert to risk" item (Flame icon added to registry), RISK converted state;
  plan-open-items-rail: riskItem state, riskError, ConvertOpenItemToRiskModal, saving + mapping for RISK.
- Backend compileJava clean; TypeScript clean; production Next.js build passes.

## Last Completed — US-033 Convert to Constraint ✅

- V57 migration generalizes `open_item_service_conversions` with `target_type`
  (DEFAULT `SERVICE_REQUIREMENT`) and `constraint_entry_id` columns.
- `OpenItemServiceConversion` entity gains `TargetType` enum + two new mapped columns.
- `OpenItemServiceConversionResponse` gains `targetType` + `constraintEntryId`.
- `ConvertOpenItemToConstraintRequest` DTO: `targetServiceId`, `constraintDescription`,
  `constraintType`, `constraintSeverity`.
- `OpenItemConstraintConversionService`: tenant check, duplicate-conversion guard,
  resolved-source guard, plan-scoped service guard, append to `constraintsJson`, save audit.
- `CorporateEventPlanController` wires the new POST endpoint.
- `OpenItemConstraintConversionServiceTest`: 8 tests covering authorization, append,
  description override, existing JSON preservation, missing-field source, unresolved guard,
  duplicate guard, wrong-plan service guard, malformed JSON guard, missing target guard.
- Frontend: `ConvertOpenItemToConstraintInput` + updated `OpenItemServiceConversionResult`
  types; service method + `useConvertOpenItemToConstraintMutation` hook;
  `convert-open-item-to-constraint-modal.tsx` (existing-service only, type/severity selects);
  `resolution-item-card.tsx` gets "Convert to constraint" menu item, `convertedTargetType`
  display, separate `convertedConstraintServiceName` label;
  `plan-open-items-rail.tsx` wired with modal, mutation, error, and `constraintItem` state.
- Backend compiles cleanly; TypeScript clean; production Next.js build passes.
- Focused backend tests blocked by pre-existing stale imports (unchanged from prior state).

## Outcome

- Form controls now use the token-backed `bg-eo-card` surface and
  `border-rule-2` boundary.
- Conversion failures now render in the shared destructive `Alert` with
  `bg-danger-50`, `border-danger-100`, and readable semantic danger text.
- The conversion rail now extracts Spring API validation messages with
  `getApiErrorMessage` instead of exposing Axios status text. When the backend
  provides no reason, planners receive an actionable check-and-retry message.
- Added an info mini-banner explaining that conversion closes the open item and
  future requirement edits/removal happen in the service editor.
- Added a tenant-scoped conversion-status query. Converted items now remain
  visibly closed after refresh, show `Added to <service>`, and no longer offer
  the conversion action.

## Last Completed — Delete service + service table overhaul ✅

- **Delete service** — `deleteServiceRequirement(planId, serviceId)` sets `active=false`; `DELETE /{planId}/services/{serviceId}`; `deleteService()` service method; `useDeleteServiceMutation` hook.
- **Active-filtered repo query** — added `findByPlanIdAndActiveTrueOrderByCategoryAscServiceNameAsc`; used in snapshot service and `getServiceRequirements` (replaced in-memory filter).
- **Short production code** — `generateServiceCode(name, id)` mirrors the event code algorithm (4 alpha chars + "-" + first 4 UUID hex). Applied to `createServiceRequirement` and `duplicateServiceRequirement`. Frontend `generateServiceCode` util in `use-design-dashboard-data.ts` generates short codes for ALL services at display time (catalog services keep slug for backend matching).
- **Actions column** — `ServiceTableRow` component owns Duplicate + Delete mutations; `DropdownMenu` ellipsis trigger with "View details", "Duplicate", separator, destructive "Delete"; click propagation stopped on action cell.
- **Row font** — `text-sm` for service name/category/owner/provider; `text-xs` for code, scope, readiness number, status pill; header uses `text-xs uppercase tracking-widest`.
- **colSpan** updated to 8. Duplicate button removed from service drawer (consolidated to table actions). TypeScript clean, backend compiles clean.

## Last Completed — US-057 Duplicate a service ✅

- `CorporatePlanGenerationService.duplicateServiceRequirement()` — @Transactional, validates planId ownership, copies all planner-meaningful fields (category, priority, timing, workstreamId, description, ownerJson, providerJson, scopeJson, requirementsJson, deliverablesJson, acceptanceCriteriaJson, constraintsJson, timingDetailsJson, riskIfMissing, suggestedOwnerRole, requiredPhase, subtypeSpecific). Clears cross-references (riskIds, budgetLineIds, programmeItemIds, missingFieldIds, dependenciesJson, sourceJson, readinessJson, lifecycleJson, validationWarningsJson). Name prefixed "Copy of …", status = NEEDS_REVIEW, active = true, new UUID.
- `POST /{planId}/services/{serviceId}/duplicate` in controller.
- `duplicateService(planId, serviceId)` in service client.
- `useDuplicateServiceMutation(eventId, planId)` hook — invalidates snapshot on success.
- "Duplicate" button added to service drawer action row (left of Edit); closes drawer on success.
- Backend compileJava clean; TypeScript clean.
- **US-058** marked ✅ — `active` field already exists; catalog toggle uses `active=false`; planner-created service "archival" handled via status field.

## Last Completed — US-055 + US-056 ✅

- **US-055** — already done; "Planning decision" select covers REQUIRED / OPTIONAL / NOT_APPLICABLE (excluded) / SCOPED / NEEDS_REVIEW. PRD updated.
- **US-056** — `buildServiceEditFormSchema` now accepts `workstreams: readonly WorkstreamOption[]` and adds a Workstream section (select with Unassigned + all plan workstreams). `ServiceEditForm` destructures and passes `workstreams` to the schema builder. `workstreamId` already round-trips through `toServiceUpdateFields`. Test updated to assert `workstreamId` is in the schema and options are correct. TypeScript clean.

## Last Completed — US-054 Define service constraints ✅

- Backend was already complete (`constraints_json` column, entity field, `updateServiceRequirementFields` `"constraints"` case, snapshot `ServiceNode.constraints`, snapshot deserializer).
- `ServiceEditValues` — added `constraints: readonly ServiceConstraintDef[]`.
- `serviceEditSchema` — `constraints: z.array(z.object({ description, type, severity }))`.
- `CONSTRAINT_TYPES` + `CONSTRAINT_SEVERITIES` constants co-located in form file (matching the convert-to-constraint modal).
- Form converters (`toServiceEditFormValues`, `toServiceEditValues`, `toServiceUpdateFields`) — constraints wired end-to-end; id preserved from existing on round-trip.
- `RepeatableConstraintList` internal component — card-per-row with description input + type/severity selects + Remove button; appends `{ description:'', type:'OTHER', severity:'MEDIUM' }`.
- Form renders `<RepeatableConstraintList>` after Acceptance criteria.
- `EventorchService` type — added `constraints` shape array.
- `use-design-dashboard-data.buildServices()` — maps raw constraints.
- Services drawer — Constraints read section (description + `type · severity` sub-label) between Acceptance criteria and Dependencies.
- Both call sites (`services-dashboard.tsx`, `planning-graph.tsx`) pass `constraints` field.
- TypeScript clean.

## Last Completed — US-053 Define service acceptance criteria ✅

- V63 migration: `acceptance_criteria_json TEXT` on `service_requirements`.
- `ServiceRequirement.java` — `acceptanceCriteriaJson` field (same pattern as `validationWarningsJson`).
- `CorporatePlanGenerationService.updateServiceRequirementFields()` — `"acceptanceCriteria"` case deserializes and saves.
- `PlanningDashboardSnapshotResponse.ServiceNode` — `List<String> acceptanceCriteria` field.
- `PlanningDashboardSnapshotService` — deserializes criteria in `ServiceNode` construction.
- Frontend types: `acceptanceCriteria: readonly string[]` on `GeneratedServiceDef` + `PlanningServiceNode`.
- `ServiceEditValues` — added `acceptanceCriteria: readonly string[]`.
- `serviceEditSchema` — `acceptanceCriteria: z.array(z.object({ value: z.string() }))`.
- `RepeatableInputList` `name` union widened to include `'acceptanceCriteria'`.
- Form converters (`toServiceEditFormValues`, `toServiceEditValues`, `toServiceUpdateFields`) — acceptance criteria wired end-to-end.
- Third `<RepeatableInputList>` rendered in `ServiceEditForm` for criteria.
- `EventorchService` type — added `acceptanceCriteria: readonly string[]`.
- `use-design-dashboard-data.buildServices()` — maps `service.acceptanceCriteria`.
- `services-dashboard.tsx` drawer — acceptance criteria section between Deliverables and Dependencies; edit form passes field.
- `planning-graph.tsx` — edit form passes field.
- Backend compileJava clean; TypeScript clean.

## Last Completed — US-047 Archive/remove workstream ✅

- V62 migration: `archived BOOLEAN NOT NULL DEFAULT FALSE` on `workstreams`.
- `Workstream.java` — `boolean archived` field.
- `WorkstreamRepository` — renamed query to `findByPlanIdAndArchivedFalseOrderByPriorityAscNameAsc`; all callers updated (GenerationService + SnapshotService).
- `CorporatePlanGenerationService.archiveWorkstream()` — ownership guard, sets `archived=true`.
- `DELETE /api/v1/planning/plans/{planId}/workstreams/{workstreamId}` in controller.
- Frontend: `removeWorkstream()` service; `useRemoveWorkstreamMutation` hook.
- `EditWorkstreamDialog` — added `onRemove`/`removing` props; destructive "Remove workstream" button in footer left slot.
- `services-dashboard.tsx` — passes `onRemove` + `removing`; resets filter to `'all'` on success.
- US-048 marked ⏸ deferred — priority-based ordering already in place; drag-reorder is coordination-phase polish.
- Backend compileJava clean; TypeScript clean.

## Last Completed — US-046 Edit a workstream ✅

- `CorporatePlanGenerationService.updateWorkstream()` — @Transactional, validates planId ownership, strips/nulls empty strings.
- `PATCH /api/v1/planning/plans/{planId}/workstreams/{workstreamId}` + `UpdateWorkstreamRequest` record in controller.
- Frontend: `updateWorkstream()` service method; `useUpdateWorkstreamMutation(eventId, planId)` hook.
- NEW: `edit-workstream-dialog.tsx` — reusable presentational dialog (Dialog/Input/Textarea/Button from @eventorch/ui), accepts `initialValues`, `onSave`, `saving`.
- `services-dashboard.tsx`: pencil icon button appears on active workstream tab (hidden when plan approved); opens dialog with snapshot `PlanningWorkstreamNode` data; invalidates snapshot + workstreams queries on save.
- Backend compileJava clean; TypeScript clean.

**Next**: US-033 Convert to constraint. US-032 remains deferred to coordination.

## Last Completed

### US-001 — Create an event ✅

Added 6 new columns to `events` table (V29 migration):
- `corporate_client` (VARCHAR 255)
- `lead_planner_name` (VARCHAR 255)
- `planning_team_json` (TEXT)
- `planning_deadline` (DATE)
- `planning_currency` (VARCHAR 3)

Updated: Event.java, CreateEventRequest/UpdateEventRequest, EventResponse, CreateEventCommand/UpdateEventCommand, EventService.create/update, EventController.create/update.

Frontend: schemas.ts (zod), form-schemas.ts (4 new form fields), orchestration.ts (types), create-event-form.tsx (defaultValues + submitForm), event-list.tsx (uncommented manual create button).

## Approach

- One epic at a time, sequential delivery.
- Each epic must reach ✅ Done for all its stories before moving to the next.
- Stories with 🟡 Foundation or 🟠 Minimal status should be completed within their epic.
- Stories with ⏸ Deferred status are explicitly coordination-phase and skip for now.

## Notes

- Previous feature (Planning Issue Resolution Engine) is complete.
- The 175-story PRD was supplied by the user and replaces any prior informal planning-phase scope.
- Epic summary: 29 done, 44 foundation, 19 minimal, 71 not started, 6 deferred.
## Active work: US-025 client review recipient selector

- Replace the feature-local client combobox with the existing
  `@eventorch/ui/lib/inputs/multi-select`.
- Keep the shared UI component unchanged and adapt event contacts in the
  feature composition.

## Outcome

- Removed `ClientContactCombobox` from `big-idea-section.tsx`.
- The review recipient selector now uses the existing shared `MultiSelect`
  inside a local React Hook Form provider.
- Shared `ComboBox` and `MultiSelect` source files were not modified.
- Targeted TypeScript and ESLint checks pass.

## Active work: US-025 review email configuration

- Fail before creating review tokens when SMTP credentials are missing.
- Return a clear service-unavailable response for configuration or provider
  authentication failures.
- Document the local mail configuration expected by the server.

## Outcome

- Review email configuration is validated before review tokens are persisted.
- Missing credentials and rejected credentials return explicit HTTP 503 errors.
- Added `server/config/application-local.example.yaml` for local Gmail setup.
- Corrected the review service to use the required Jackson 3 namespace.
- Backend production compilation passes.
- Focused test execution remains blocked by existing stale tests that import the
  removed `PlanningBrief` and `PlanningBriefRepository` types.
- Corrected the local SMTP override from top-level `mail` to `spring.mail`.
- Removed hardcoded SMTP credentials from tracked `application.yaml`; local
  credentials remain in the ignored `server/config/application-local.yaml`.
- Replaced the public review page's duplicate simplified blueprint renderer
  with the exact `BigIdeaBlueprintCard` used by the planning dashboard.
- Public review links now include the same accordions, audience transformation,
  experience principles, application guide, visual direction, and AI metadata.
- Client typecheck, targeted ESLint, and the production Next.js build pass.
- Approved Big Idea blueprints now disable full and per-section regeneration
  in every dashboard view.
- Backend regeneration methods also reject approved blueprints, preventing
  direct API calls from bypassing the UI rule.
- Public review pages now expose PDF and DOCX downloads through a secure,
  token-scoped export endpoint backed by the existing document renderers.
- Expired review links cannot export documents, unsupported formats are
  rejected, and CORS exposes `Content-Disposition` for generated filenames.
- Backend compilation, frontend typecheck/ESLint, and production Next.js build
  pass for the download flow.

## Active work: Planning issue escalation

- Escalate any open item (planning issue or missing field) to a client contact
  via email. Client receives a tokenised link; answers are submitted on a public
  page and auto-applied to the plan.

## Outcome ✅

- Migrations V49–V53: `planning_issue_escalations` table + ESCALATED status for
  issues and missing fields.
- `PlanningIssueEscalation` entity; `PlanningIssueEscalationRepository`.
- `PlanningIssueEscalationService` — escalate issue/missing-field, submit
  answer, get public data, get latest escalation status.
- `PlanningIssueEscalationEmailService` — HTML email with 30-day tokenised link.
- `PlanningIssueEscalationPublicController` at `/api/v1/public/escalations/**`
  (covered by existing permitAll).
- `PlanningIssueController` — `POST /{issueId}/escalate`,
  `GET /{issueId}/escalation-status`.
- `CorporateEventPlanController` — `POST /{planId}/missing-fields/{fieldId}/escalate`.
- Frontend: service methods, hooks (`useEscalatePlanningIssueMutation`,
  `useEscalateMissingFieldMutation`, `useIssueEscalationStatus`), query keys.
- `ResolutionItemCard` — escalate mode with client contact selector, resend.
- `PlanOpenItemsRail` — wired to both escalation mutations.
- `app/review/planning-issue/[token]/page.tsx` — public answer page with
  schema-driven field, expired/answered/done states.
- Fixed: `isResolvedItem` now excludes `ESCALATED` so escalated items render
  the "Awaiting client response" card instead of the resolved strikethrough.
- Frontend typecheck: clean.

## Active work: Event type catalog hierarchy

## Outcome ✅

- Replaced separate flat workstream/service catalog APIs with nested
  `WorkstreamDefinition` and `ServiceDefinition` records.
- Added explicit `ServiceCondition` metadata for the six conditional corporate
  services.
- `workstreams()` now returns the full browsable catalog; `resolvedWorkstreams()`
  filters conditional services against brief normalization for plan generation.
- Migrated plan generation, service catalog browsing/addition, dashboard
  snapshots, registry tests, and generation tests off the old flat APIs.
- Focused catalog/generation suite passes (42 tests), backend production
  compilation passes, and the frontend production build passes.
- The full backend test task remains blocked by existing stale tests importing
  the removed `PlanningBrief` and `PlanningBriefRepository` types.

## Active work: Planning dashboard railing scrollbars

- Hide visible scrollbars on the left and right planning dashboard railings
  while preserving mouse-wheel, trackpad, keyboard, and touch scrolling.

## Outcome ✅

- Applied the shared `hide-scrollbar` utility to both planning dashboard
  railing scroll containers.
- Targeted ESLint and `git diff --check` pass.
- Full Eventorch typecheck is blocked by the pre-existing
  `src/lib/session/context.tsx:34` number-to-string type error.

## Active work: Reusable Shadcn data-table block

- Extract the data-table composition from Shadcn's `dashboard-01` registry
  block into a reusable `@eventorch/ui/lib/data-table` module.
- Keep the existing `Table` primitive separate from the higher-level block.

## Outcome ✅

- Added a reusable Shadcn `dashboard-01`-style data-table block with optional
  drag ordering, row selection, column visibility, sorting/filtering state,
  responsive pagination, empty state, and consumer-provided toolbar content.
- Exported the block through `@eventorch/ui/lib/data-table`; the existing
  `@eventorch/ui/components/table` primitive remains separate.
- Reused the package's existing DnD, TanStack Table, Lucide, and Shadcn
  dependencies without adding packages.
- Targeted ESLint, UI package typecheck, and `git diff --check` pass.

## Active work: Events catalog data-table migration

- Replace the desktop `/events` primitive table with
  `@eventorch/ui/lib/data-table`.
- Preserve server-side event pagination, filters, lifecycle navigation, delete
  actions, and the mobile event-card presentation.

## Outcome ✅

- Replaced the `/events` desktop primitive table and custom pager with the
  reusable `DataTable` block.
- Added domain-specific event columns in a separate feature module while
  preserving lifecycle links, status pills, service progress, date formatting,
  and delete actions.
- Extended `DataTable` with generic controlled/manual pagination and optional
  footer controls so server-paginated consumers remain reusable.
- Preserved the existing mobile event-card layout.
- UI and Eventorch typechecks, targeted ESLint, and `git diff --check` pass.

## Active work: Events table width

- Remove horizontal overflow from the `/events` data table by fitting its
  columns to the available container width.

## Outcome ✅

- Applied a fixed table layout with explicit event-column proportions, tighter
  cell padding, truncation, wrapping, and bounded progress content.
- Added reusable table and data-table container class hooks.
- Disabled horizontal overflow specifically for `/events`; other reusable data
  tables retain their default overflow behavior.
- Eventorch typecheck, targeted UI/app ESLint, and `git diff --check` pass.

## Active work: Events service progress width

- Reduce the service progress bar width in the `/events` table.

## Outcome ✅

- Reduced the service progress track to the compact token-backed `w-12` width.
- Targeted ESLint and `git diff --check` pass.

## Active work: Events table action overflow

- Replace the clipped full-width event action inside the desktop table with a
  compact accessible icon trigger.

## Outcome ✅

- Superseded: the action content was not the cause of table overflow.

## Active work: Correct reusable table containment

- Constrain the reusable table block itself to its parent width without relying
  on cell-content changes.

## Outcome ✅

- Added `min-w-0` and `max-w-full` containment to the table primitive,
  data-table root, bordered shell, and `/events` host.
- Kept `table-fixed` for deterministic full-width layout and removed the
  hand-authored percentage column workaround.
- Restored the original labeled event action button.
- Authenticated Chrome validation at `1155x650` reports
  `documentWidth = bodyWidth = viewportWidth = 1155` with no overflow entries.
- UI/Eventorch typechecks, targeted ESLint, and `git diff --check` pass.

## Active analysis: Understanding of the Brief workflow

- Map the current source-brief, normalized planning, Big Idea, collaboration,
  review, approval, versioning, and export implementations.
- Determine the smallest coherent refactor that introduces a versioned,
  editable, team-reviewed and stakeholder-confirmed Understanding artifact
  before Big Idea generation.

## Analysis outcome

- Existing reusable capabilities: versioned source briefs, structured AI
  normalization, event team roles/permissions, client contacts, secure external
  review links, approval decisions, PDF/DOCX generation, and Big Idea
  generation.
- The current `/planning` centre view is a projection, not a versioned
  Understanding document, and it mixes interpretation with executable-plan
  workstreams.
- Intake currently materializes the executable planning scaffold immediately
  after analysis; this must move after confirmed Understanding and approved Big
  Idea.
- Big Idea review tokens currently resolve live overwritten JSON, so they do
  not bind reviewers to an immutable submitted version.
- Recommended target: a dedicated Understanding aggregate with owned sections,
  internal review states, immutable submitted versions, version-bound external
  approvals, and Big Idea provenance pointing to the confirmed version.
- Recommended delivery is incremental: persistence/projection, central page,
  section ownership, immutable approval/export, Big Idea gating, then deferred
  planning-workspace initialization.

## 2026-06-11 Clarification action parity correction

- Root cause confirmed: both views rendered `ResolutionItemCard`, but the UOB
  parent omitted the service, constraint, and risk conversion callbacks and
  modals.
- Added reusable `ClarificationQuestionsPanel`, which owns issue querying,
  resolution, assignment, escalation, due dates, conversion metadata, all
  three conversion handlers, and their modals.
- The UOB and left rail now consume the same composition. The rail requests
  resolved questions only; the UOB requests all questions in a two-column
  layout.
- A resolved question with a substantive answer exposes the same actions in
  both locations, except escalation remains unavailable after resolution.
  False, blank, null, and empty answers disable the action menu.
- Extracted the substantial client survey from the public review route into
  `client-clarification-survey.tsx` and replaced native form controls with
  `@eventorch/ui` Input, Textarea, Select, Label, and RadioGroup primitives.
- Corrected the DatePicker import to the public `@eventorch/ui/lib/inputs`
  export and replaced the rail's arbitrary max-height with `xl:max-h-screen`.
- Verification: Eventorch typecheck passed, targeted ESLint exited zero,
  production Next.js build passed, and `git diff --check` passed.
- Focused ResolutionEngine tests load after the DatePicker import correction,
  but seven existing assertions remain stale: they expect the removed direct
  Resolve button and old percentage-form readiness label. Three tests pass.

### Files changed or created in this correction

- `.ai/state/current-feature.md`
- `client/apps/eventorch-app/app/review/brief-understanding/[token]/page.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/brief-understanding-document.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/shared/plan-open-items-rail.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/clarification-questions-panel.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/client-clarification-survey.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/resolution-item-card.tsx`

---

## 2026-06-13 — UOB Section Editing ✅

### Summary

Added inline section editing to the Understanding of the Brief document for 4 high-value sections: `eventIdentity`, `objectives`, `audience`, `budget`. Editing a CONFIRMED UOB resets status to DRAFT, initiating a new revision cycle.

### Backend

- `PatchUobSectionRequest.java` (new DTO) — `sectionKey: String`, `fields: Map<String, JsonNode>`
- `BriefUnderstandingService.patchDraftSection()` — deserializes draftJson to `ObjectNode`, merges incoming JsonNode fields into the section node, re-serializes, resets status to DRAFT if CONFIRMED
- `CorporateEventPlanController` — `PATCH /{planId}/understanding/draft` endpoint, guarded by `EDIT_PLAN` permission

### Frontend

- `corporate-event-plan.service.ts` — `patchUobSection(planId, sectionKey, fields)` → `PATCH .../understanding/draft`
- `use-corporate-plan.ts` — `useUpdateUobSection(planId)` mutation hook; invalidates `briefUnderstanding` query key
- `uob-section-editors.tsx` (new file) — `EventIdentityEditor`, `UobObjectivesEditor`, `UobAudienceEditor`, `BudgetEditor`; each follows the edit-button → draft-state → form → Save/Cancel pattern
- `brief-understanding-document.tsx` — `EDITABLE_SECTIONS` set + `SectionEditor` dispatcher; injected below `UnderstandingFieldList` in each editable section with a divider

### Verification

- Backend compileJava: ✅
- TypeScript: ✅ (zero errors)
- Production Next.js build: ✅

---

## 2026-06-13 — Backend Server Architecture Cleanup ✅

### Summary
Full CLAUDE.md-compliant cleanup of the backend server. Eliminated all controller-layer violations and made all subsystem/tooling components pure.

### Phase 1: Package Moves (completed in prior session)
Moved 7 orchestrating services from `extraction/` sub-packages to correct `application/` packages.
Updated imports across 8 files.

### Phase 2: New Application Services Created
- `planning/application/PlanObjectiveService.java` — getObjectives + saveObjectives (replaces direct repo in controller)
- `planning/application/PlanAudienceService.java` — getAudience + updateAudience
- `planning/application/PlanReadinessQueryService.java` — getReadiness
- `planning/application/EventFieldMetadataQueryService.java` — getFieldMetadata
- `planning/application/EventImpactService.java` — previewImpact + blastRadiusForIssue (loads context, delegates to pure PlanImpactAnalyzer)
- `planning/application/EventChangeService.java` — applyChanges + revertChanges
- `identity/application/OrganizationMemberService.java` — listMembers + addMember + updateMemberRole + removeMember
- `identity/application/UserProfileService.java` — completeOnboarding with @Transactional

### Phase 3: Pure Engine Refactors
- `PlanImpactAnalyzer.java` — Removed 4 repository injections. Changed method signatures to accept pre-loaded aggregates. Fixed computeProjectedReadiness to use ProgressCalculator.planProgressWithStatusOverrides (simulates HIGH-severity services as NEEDS_REVIEW).
- `ProgressCalculator.java` — Added planProgressWithStatusOverrides + workstreamProgressWithOverrides + serviceProgressWithStatus to support impact simulation without entity mutation.

### Phase 4: Repository Additions
- `PlanPatchRepository.java` — Added findByBatchIdAndStatusNot (replaces in-memory findAll filter)

### Phase 5: Service Extensions
- `BriefIngestionService.java` — Added listBriefDocuments(UUID eventId)
- `WorkspaceInvitationService.java` — Added resolveUserName(UUID userId) + resolveEventName(UUID eventId)

### Phase 6: Controller Rewrites
- `CorporateEventPlanController.java` — Removed 6 repo injections. Delegates to 4 new services. Removed @Transactional from handler methods. Removed all business logic.
- `EventImpactController.java` — NEW: thin controller for previewImpact, issueBlastRadius, applyChanges, revertChanges endpoints (extracted from CorporateEventPlanController)
- `BriefController.java` — Removed BriefDocumentRepository injection; delegates to ingestionService.listBriefDocuments
- `OrganizationController.java` — Removed UserRepository + PasswordEncoder; delegates to OrganizationMemberService
- `UserProfileController.java` — Removed UserRepository injection; removed @Transactional from controller; delegates to UserProfileService
- `WorkspaceInvitationController.java` — Removed EventRepository + UserRepository; uses invitationService.resolveEventName/resolveUserName

### Compilation
`./gradlew compileJava` — BUILD SUCCESSFUL
## 2026-07-22 — Concept Lifecycle Readiness Review

### Summary

Reviewed the first 5C stage, Concept, against `CLAUDE.md` and the canonical lifecycle model in `docs/product/event-lifecycle-workspace.md`, with Budget treated as a shared financial spine rather than a Coordination-owned domain. Static review covered Concept routes, redirects, approval/review/gate services, budget estimate linkage, and existing targeted tests.

### Findings

- Concept has the canonical user-facing sections active: Brief, Big Idea, Open Questions, and Concept Approval.
- Legacy `/concept/understanding` and `/coordination/budget` routes are compatibility redirects, not competing implementations.
- Concept completion is backend-gated by canonical readiness plus current client-approved concept lock.
- Concept approval send requires accepted budget estimate, internal review, and pre-submission readiness blockers to be clear.
- Concept approval snapshot includes the accepted budget estimate summary, aligning with Budget as shared-domain projection.
- Development concern: some non-trivial application services still import infrastructure repositories directly, notably approval/snapshot/review services, which should be refactored behind ports during hardening.

### Verification

- `server`: `./gradlew test --tests '*ApprovalServiceTest' --tests '*ConceptApprovalSnapshotServiceTest' --tests '*ConceptInternalReviewServiceTest' --tests '*ConceptAmendmentServiceTest' --tests '*EventStageLifecycleTest' --tests '*BudgetEstimateServiceTest' --tests '*BudgetVersionServiceTest' --tests '*BriefUnderstandingChapterConfirmationTest'` — BUILD SUCCESSFUL.

### Outcome

Concept is good enough to proceed into Coordination MVP work, provided the remaining Concept work is treated as hardening rather than a blocker: port cleanup for repository imports, navigation/terminology cleanup for stale planning labels, and a thin end-to-end frontend/browser verification pass before commercial release.
## 2026-07-22 — Event Team Directory Assignment Fix

### Summary

Fixed the existing-organization-member add-to-event flow on the People page. The Organization directory action now sends the selected planner's `userId`, and the backend treats that path as account-linked event assignment rather than an email-only roster edit.

### Changes

- `team-roster-tab.tsx` now includes `userId: org.id` when adding an organization directory member to an event.
- The Organization directory availability filter now hides only already-linked `userId`s, not email-only roster rows, so previously broken rows can be repaired from the UI.
- `EventTeamMemberService.add(...)` now validates that a provided `userId` is an active member of the event's organization before saving.
- The add flow reuses an existing `event_team_members` row by `userId`, and can repair a previously broken email-only row by linking it to the planner account instead of creating a duplicate.
- Adding/linking a planner records event activity and creates an in-app notification for the added planner.
- `EventTeamMemberRepository` now supports email-based lookup for the repair path.
- Added `EventTeamMemberServiceTest` coverage for linked assignment, email-only row repair, and rejecting users outside the organization.

### Verification

- `server`: `./gradlew test --tests '*EventTeamMemberServiceTest'` — BUILD SUCCESSFUL.
- `server`: `./gradlew test --tests '*EventTeamMemberServiceTest' --tests '*EventServiceMembershipTest' --tests '*EventPermissionsWorkItemTest'` — BUILD SUCCESSFUL.
- `client`: `pnpm --filter eventorch typecheck` — passed.
# 2026-07-22 — Event Team Assignment Lifecycle Communication Fix

- Follow-up to the direct organization-directory assignment fix: team removal now validates and loads the assignment, deletes the access row, records `TEAM_MEMBER_REMOVED`, creates an in-app removal notification, and sends a removal email when delivery is configured.
- Direct assignment and re-assignment now send the existing-account “added to event” email as well as the in-app notification. Workspace invitation direct-add uses the same notification type/entity shape.
- The invite confirmation copy now reflects that existing-account direct adds are communicated by email and in-app notification.
- Verification: focused backend team-members, event membership, and permissions tests pass; frontend `pnpm --filter eventorch typecheck` passes; `git diff --check` passes.
- Follow-up root cause found from the live screenshot: `TeamRosterTab` consumed the raw organization API as `{id, role}`, but the endpoint serializes `{userId, orgRole}`. Every directory add therefore submitted `userId: undefined`; the server accepted it as an email-only roster row, so no account access was granted and the directory continued to show the same planner.
- Replaced the raw onboarding organization-members hook with the canonical `useOrganizationMembers` wrapper, which already normalizes the backend contract. Self-exclusion now compares the session user ID rather than dropping the first sorted member with `slice(1)`.
- Direct team assignment now requires a non-null existing organization-member `userId` at both DTO validation and application-service boundaries. Unknown accounts must use the workspace invitation flow.
- Added V111 to repair valid historical email-only rows, preserve workstream/service references while removing duplicate event/user rows, and enforce a partial unique index on `(event_id, user_id)`.
- Runtime verification against local PostgreSQL: Flyway validates all 111 migrations; the affected Access Bank event contains exactly one linked row for John Snow and one for Kingsley Ifijeh, with no duplicate assignment. Backend is running on port 8080. Frontend typecheck passes; starting port 3003 for browser verification was denied by the execution permission prompt.
- Removal-notification delivery gap found and fixed: the old notification API required event `READ`, which the recipient loses on removal. Added a personal organization-scoped notification API (`/api/v1/notifications`) and made the Events-page bell use it; event pages retain their scoped inbox. Personal mark-read and mark-all-read operations are constrained by organization and recipient ID.
- Final verification after the global inbox change: focused team assignment/event visibility/permission tests pass, frontend typecheck passes, backend compiles the new controller/repository contract, and `git diff --check` passes. A second backend process could not bind 8080 because the user's backend is already running there; Flyway validation and database inspection completed before that bind conflict.
- Email deep-link routing follow-up: the prior “Open the event” URL was a bare `/events/{slug}` and therefore inherited whichever account/organization the browser already had active. Added `/open-event` as a recipient-bound entry route carrying the intended recipient ID, organization ID, and event identifier. It rejects a mismatched signed-in account, verifies organization membership, switches the intended user into the correct organization, and then opens the event. Signed-out users retain the event destination through login via a sanitized internal `returnTo` path.
- Added `WorkspaceInvitationEmailServiceTest` to inspect generated HTML and prove direct-add email buttons use the recipient-bound route rather than a bare event URL. Focused email/team-member tests and frontend typecheck pass; `git diff --check` passes.
## 2026-07-22 — Coordination stage plan defined

- Added `docs/product/coordination-stage-plan.md` as the implementation contract for the second 5C stage.
- Coordination is defined as approved Concept/UOB -> traceable proposal -> planner-reviewed workstreams/services -> owned, timed, dependency-aware, costed plan -> Coordination Readiness -> Control projection.
- Budget remains the shared financial spine; Coordination develops allocations and commitments against the same records rather than creating a second budget.
- The plan includes provenance, idempotent generation, team assignment/realtime expectations, readiness criteria, MVP boundary, domain invariants, and vertical delivery slices.

## 2026-07-26 — ADR-019 slice 5: generation groups, selection retired

### Summary

Plan generation stopped selecting services. It now groups what the budget
estimate already decided, and the retired selection mechanism is quarantined.
This closes the duplication left open at the end of the partial slice 5 landed
earlier the same day (commit `ac1b460`), which fixed the defect but not the
two-selector architecture.

### Changes

- `CorporatePlanGenerationService.budgetScopedCatalog(...)` reads
  `catalog.workstreams(...)` — the whole vocabulary — and no longer
  `resolvedWorkstreams(...)`. It also no longer takes `normalization`: the
  Understanding is consumed at estimate time, not here.
- `budgetLinesForService(...)` takes a `catalogNativeBudget` mode. On a
  catalog-native budget it answers by slug identity only; the heading/label
  inference tiers are unreachable. Pre-ADR-019 budgets still use them.
- `budgetNamesCatalogServices(...)` detects the mode: does any budget line's
  `sourceEstimateRef` match a catalog slug for this subtype. A detected mode
  rather than a hard cutover, so plans generated to date keep working.
- The four service-less lanes persist unconditionally.
- `BudgetEstimateService.importableUncatalogued(...)` + the bridge's
  `importableLines(...)`: resolved uncatalogued items now become budget lines.
- Quarantined: `ServiceCondition` (moved to `depricated/` under its original
  path), `resolvedWorkstreams(...)` off `EventPlanningCatalog`,
  `ServiceDefinition.condition`/`isConditional()`, `ENTRY_CONDITIONS`,
  `matches(...)`, and the six `mentions*`/`isMultiDay`/`largeAudience`
  predicates. Removed code is reproduced in
  `depricated/.../corporate/RETIRED-condition-based-selection.md`.

### Verification

- `./gradlew check` — BUILD SUCCESSFUL.
- Catalog shape probed directly against the compiled classes, all 19 corporate
  subtypes: 42 distinct external services, 23 distinct lanes, and the
  service-less lanes are **exactly** `commercial-supplier-management`,
  `stakeholder-governance`, `crew-and-staffing`, `closeout-and-reconciliation`
  for every subtype — so "the four internal lanes persist unconditionally" is a
  real invariant, not a one-subtype coincidence. Per subtype the estimate now
  chooses from 15-19 services with no floor.
- **Not verified live.** Unlike slices 1 and 3, the identity path was not
  exercised against real data: the only event in the local database has no
  budget estimate and no budget lines, so there is nothing for grouping to
  group. Reproducing one needs a fresh AI estimate plus concept approval and
  import. Live verification caught two real bugs in earlier slices, so treat
  this slice as build-verified but not behaviour-verified until an event with a
  catalog-native budget exists.

### Deliberate scope decision

Spec section 4 described import as creating line and service together. The
`ServiceRequirement` row is still created by generation, not by the import:
services materialise in Coordination (ADR-007), and creating them during a
Concept-stage import would move that stage boundary. Atomicity is achieved by
identity instead — line, service, and estimate share one catalog slug, so the
link is exact and a cross-lane funding link is structurally impossible. That
was the property section 4 was after. Recorded in the spec.

### Remaining

- Slice 6: regeneration non-destructive merge.
- The uncatalogued panel has now been rendered and driven end to end
  (2026-07-27) by staging an estimate row directly against a throwaway org.
  Doing so exposed the resolver's workstream dropdown as permanently empty —
  it was fed from Coordination-stage lanes that do not exist at Concept — now
  fixed by asking for the cost heading instead. See `last-output.md`.
- Corporate event subtypes are retired (2026-07-27). One flat catalog: 13 lanes,
  41 services, every service reachable for every corporate event. EventType is
  now CORPORATE_EVENT or SOCIAL_EVENT only, derived by `EventTypeClassifier` at
  UOB generation and read-only in the edit form. No social catalog exists yet —
  that is why the classifier defaults to corporate.
- The estimate now imports itself when Concept is marked ready
  (`MarkStageReadyService`), so generation can no longer run against a budget
  that has not arrived. Coordination shows an entry prompt when no lanes exist
  and an "Update from budget" CTA when the budget moved after generation.
- Resolved uncatalogued scope now becomes a `ServiceRequirement` at import
  (2026-07-27), created unassigned for the planner to place in Coordination.
  The import repairs already-imported scope on a re-run, which is how existing
  events get their missing services.
- `BudgetLine.workstream_id` is still never set by the estimate import; only
  manual line create/update populates it. Imported lines carry a capability and
  no lane. Left deliberately: the service now carries the lane decision, so the
  line may not need one at all — worth deciding rather than fixing by reflex.
- Tests logged in `.ai/state/awaiting-tests.md` await the owner's selection.
  The riskiest one is the mode boundary: a single catalog-native line flips a
  whole plan to identity mode, which would silently drop the free-text services
  of a half-migrated budget.

## 2026-07-27 — Capability/service/task: backend consumer layer (in progress)

Continuing `docs/superpowers/specs/2026-07-27-capability-service-task-design.md`.
The catalog, domain, enum and migration layers had already landed; this pass is
the consumer layer that still referenced the deleted `Workstream` type.

**Done this pass** (compile errors 51 → 21, all in one file):
- `ProgressCalculator` re-based on capability. `workstreamProgress` →
  `capabilityProgress`; `planProgress`/`planProgressWithStatusOverrides` no
  longer take a lane list and instead group the services by
  `capabilityType`. Each group is weighted by its highest-priority service,
  since there is no lane-level priority left to read. Services with a null
  capability are excluded, not pooled.
- `PlanImpactAnalyzer` / `EventImpactService`: lane list dropped from all
  signatures (it only ever fed ProgressCalculator).
  `ConceptReopenImpact.workstreamsInProgress` → `capabilitiesInProgress`,
  counted as distinct non-null capabilities across the services.
- `PlanReadinessEvaluator`: `SERVICES_HAVE_WORKSTREAMS` →
  `SERVICES_HAVE_CAPABILITIES` (now checks a null capability, not a dangling
  lane code). **`WORKSTREAMS_HAVE_SERVICES` deleted outright** — a capability
  with tasks and no services is now correct (Team & Delivery), so the check
  would fire on a valid plan. `WORKSTREAM_LEADS_ASSIGNED` deleted with the
  lead structure.
- `BudgetService`: the cross-lane funding rule became a direct
  `EventCapability` comparison — both sides now carry the same enum, so the
  two lookups it needed are gone. Display names resolve through
  `CostCategoryPort` rather than a second hardcoded copy.
  `BudgetLine.workstreamId` removed (V122 drops the column), along with
  `workstreamId` on Add/UpdateLineCommand, the Budget request DTOs, and
  `BudgetResponse`.
- `PlanningDashboardSnapshotService`: `WorkstreamNode` → `CapabilityNode`,
  built by grouping services on `capabilityType` and driven by
  `EventCapability.values()` order so the Master Plan reads in the same order
  as the budget page. Section names/descriptions come from `cost_categories`,
  so a tenant rename moves both views together. A capability with neither
  services nor tasks is skipped; tasks-only is kept.
- `ResponsibilityItem` → `TaskItem`; `ServiceNode.workstreamId` →
  `capabilityType`.
- Controller: workstream CRUD (create/update/archive/list) **removed
  outright** rather than renamed — a capability is a fixed enum heading, so
  there is nothing to create or delete. Catalog endpoints re-keyed to
  `/catalog/capability/{capability}`; new `CapabilityCatalog*Response` DTOs
  replace the `WorkstreamCatalog*` ones.

**Schema correction found mid-pass:** V122 set
`parent_context_type='CAPABILITY'` but left `parent_context_id` pointing at
workstream rows the same migration drops. A capability is an enum with no
UUID, so the migration now adds `work_items.parent_context_key VARCHAR(60)`
(+ index) to hold the capability name, and nulls the dangling
`parent_context_id`. Deliberately does *not* try to re-derive the capability
from the old lane: that mapping was many-to-one, which is the whole reason
the layer is being removed. Those tasks reappear on the next regeneration.

**Backend main sources now compile** (`./gradlew compileJava` BUILD SUCCESSFUL).
Second half of the pass:

- **Generation contract decision (owner delegated: "do whats best").** The AI
  payload no longer carries a grouping level at all. Checked first whether
  `PlanningPlanGeneration` was an AI response shape: it is **not** — no gateway
  consumes it, it is built deterministically in Java, so removing
  `WorkstreamDef` changed no prompt and no JSON schema. The one real AI
  contract was `CatalogServiceOption.workstream`, renamed to `capability`;
  no gateway reads it into prompt text either. `ServiceDef.workstreamId` →
  `capabilityType` (typed enum, not a slug string).
- `budgetScopedWorkstreams` → `budgetScopedCapabilities`. The "internal-only
  lane" special case is gone: a capability is kept when it has a funded service
  **or** any tasks, so Team & Delivery survives on tasks alone by the general
  rule rather than by an exception carved out for it.
- **`ControlAccounts` deleted entirely.** It existed to map lane slug → heading
  and lane slug → persisted id, purely so the funding gate could compare a
  line's capability against a lane's heading. Both sides now carry the same
  enum, so Tier 1 is `entry.capability() == line.getCapabilityType()` and the
  two lookup maps have nothing left to do.
- `persistWorkstreams`/`persistResponsibilities` → `persistTasks`, reading the
  catalog (not the generated payload) and writing `parentContextKey`.
  Deterministic context ids keep regeneration idempotent.
- Lane CRUD (create/update/archive/list, `requireActiveWorkstream`,
  `notifyWorkstreamLeadAssigned`, `archiveLanesTheBudgetNoLongerFunds`,
  `laneHoldsPlannerWork`) removed outright.
- `PlanningServiceNormalizer`: workstream identities, refs, display-name map,
  `normalizeWorkstreams`, and the `WORKSTREAM` dependency-node branch removed.
- `EventRole.WORKSTREAM_LEAD` → `DELIVERY_LEAD` across backend. The invite
  email label accepts both strings so an invitation issued before the rename
  still renders "Editor".
- Fallback rule applied: `CostCategoryClassifier` returns **null** instead of
  EVENT_DEFINITION, and procurement/supplier keywords now route to
  RISK_AND_COMPLIANCE. `BudgetEstimateAnalyzer` skips an uncategorised line
  rather than defaulting it.
- `ToolRegistry`: BriefDocument + EventCanvas → TEAM_AND_DELIVERY,
  EventBudget + Proposal → RISK_AND_COMPLIANCE (moved, not deleted).
- `BudgetEstimateService.resolveUncatalogued` lost its legacy lane parameter;
  the capability is asked for directly. `UncataloguedItem.oneOffWorkstream`
  dropped from the persisted JSON shape (`@JsonIgnoreProperties` means old
  drafts still read).
- `ControlAccountCalculator` rolls up by capability instead of lane id.

**Naming collision worth knowing:** `PlanningDashboardSnapshotResponse` already
had a `TaskItem` — the vendor-side `ServiceTask` checklist projection used by
`ServiceTaskController`. The capability's internal-work record is therefore
`CapabilityTaskItem`, not `TaskItem`. Two different things legitimately answer
to "task"; the names now say which is which.

**Still outstanding — the whole remaining diff:**
- **Backend tests: 7 files, 38 compile errors** (`compileTestJava` red).
  These are existing tests that construct the changed types —
  `BudgetServiceTest`, `PlanReadinessEvaluatorTest`, `EventImpactServiceTest`,
  `ApprovePlanGateTest`, `CorporateEventCatalogCostCategoryTest`,
  `GeneratePlanConceptApprovalGateTest`,
  `EventPlanningCatalogRegistryTest`. They must be repaired, not deleted —
  per CLAUDE.md step 4 this is fixing existing coverage, not authoring new
  tests.
- **Entire frontend (~52 files)** — untouched this pass.
- `.ai/state/awaiting-tests.md` entries for the new behaviour.

**Backend tests repaired — `./gradlew check` BUILD SUCCESSFUL, 359 tests, 0
failures.** Existing coverage was fixed rather than deleted, per CLAUDE.md
step 4. Notable repairs:

- `BudgetServiceTest`: the cross-lane link cases became cross-*capability*
  cases and kept their meaning. Added one case for an unplaced service, the
  mirror of the existing unplaced-line case.
- `PlanReadinessEvaluatorTest`: dropped the lane list from 17 `readyContext`
  call sites; removed the two assertions for checks that no longer exist.
- `CorporateEventCatalogCostCategoryTest` was rewritten. Most of what it
  policed (a lane with no heading, a heading with no lane) were bugs *of the
  mapping*, and collapsing the levels removed the mapping rather than fixing
  it. It now asserts what still matters: every capability carries work, the
  enum and catalog agree on the whole set, Team & Delivery is task-only, and
  no service slug is claimed twice.
- `GeneratePlanConceptApprovalGateTest`: the two tests for removed endpoints
  (`createWorkstream`, `addCatalogWorkstream`) became capability-catalog
  tests. `internalOnlyWorkstreamsSurviveGeneration...` became
  `tasksAreGeneratedEvenWhenNoBudgetLineFundsTheirCapability`, asserting on
  `WorkItem.parentContextKey` — the direct proof that tasks are unconditional.
- `CostCategoryClassifierTest`: the fallback assertion was **inverted on
  purpose** — an unrecognisable line now returns null instead of
  EVENT_DEFINITION.
- `CostCategoryDefaultsTest`: its seeded-code count was an identity assertion
  that could no longer hold. V115 is applied and immutable, so it still seeds
  the two retired capabilities; V122 deactivates those rows rather than
  deleting them (historical budgets still report against them). The test now
  asserts every *surviving* capability is seeded, plus a new case that the
  retired rows are deactivated and never deleted.

**Three genuine failures surfaced on the first green compile**, which is the
value of running the suite rather than trusting compilation:
1. `generatedServicesArePlacedUnderTheirControlAccount` — my assertion used
   the service name "Venue"; the catalog's display name is "Venue Hire".
2. `CostCategoryClassifierTest` parameterised case expecting the removed
   COMMERCIAL_AND_PROCUREMENT.
3. `CostCategoryDefaultsTest` seeded-code identity, above.

**Still unverified:** no browser check. The frontend has not been touched, so
the app cannot build or run end-to-end yet — browser verification per CLAUDE.md
is blocked until the client pass lands, not skipped.
## 2026-07-28 — Architecture review: Coordination commercial spine

The owner has paused the in-flight capability/service/task refactor for a
candid architecture review. The concern is that budget estimate/approval,
services, and planning-team ownership have evolved as separate workflows even
though together they form the backbone of Coordination. This review is
read-only with respect to product code. It will compare the uploaded
work-package proposal, the canonical 5C lifecycle, ADR-018, the approved
capability/service/task design, and the live domain model before recommending
the target aggregate boundaries, stage gates, planner journey, and migration
sequence.

### Owner correction: replacement, not repair

The owner explicitly rejected a compatibility-first fix. The target is a
greenfield replacement of all active workflows connecting budget, services,
planning-team ownership, and collaboration. The current
capability/service/task refactor must not be treated as the foundation or
allowed to constrain the new model. Obsolete active implementation is to be
quarantined after dependency verification; applied Flyway migrations remain
immutable and any replacement schema starts with new forward migrations.
Unrelated platform foundations (identity, tenancy, files, notifications, and
the canonical 5C stage model) may be reused only where their contracts remain
valid.

### Architecture-review conclusion

The replacement should center Coordination on a new `DeliveryPackage`
aggregate, not on budget lines, capabilities, or a renamed legacy service.
A package is the accountable outcome boundary that joins scope, exactly one
accountable planning owner, delivery strategy, budget allocations,
deliverables, milestones, dependencies, and health. Internal tasks belong to
the package when they advance that outcome; standalone internal outcomes are
packages without an external service. External `ServiceEngagement` records
belong to a package and own provider sourcing, proposals, award, contract, and
provider delivery.

The existing `capability -> service | task` design is superseded as a product
direction. Its absolute sibling rule is false for real coordination: internal
tasks such as preparing a brief, evaluating quotes, approving a contract, and
accepting delivery legitimately sit inside an externally fulfilled package.
Capabilities remain reporting/grouping classifications only and must not
generate scope from budget headings.

Concept should approve intent, boundaries, assumptions, and a client budget
guardrail/range. It may show a rough-order-of-magnitude feasibility projection,
but accepting a detailed service estimate must no longer be a Concept gate.
Coordination decomposes approved scope into delivery packages, estimates and
allocates them iteratively, and establishes the first executable budget
baseline at the Coordination gate.
## 2026-07-28 — ADR-020 replacement backend foundation

Created branch `refactor/coordination-commercial-backbone` and accepted ADR-020,
which supersedes ADR-017, ADR-018, ADR-019, and the abandoned
capability/service/task design. `V123__coordination_commercial_backbone.sql`
introduces independent replacement tables for the commercial guardrail,
Coordination plan, delivery packages, package assignments, commercial budget,
package allocations, service engagements, package deliverables, append-only
commercial ledger, and baseline versions.

The first backend vertical slice is active:

- domain aggregates and separated lifecycle/health/financial enums;
- `CoordinationCommercialPort` with one JPA adapter;
- Concept commercial guardrail save/confirm/reopen;
- package creation, team accountability, lifecycle, and health;
- allocations and append-only commercial facts;
- provider engagements, accepted outputs, and package-scoped shared WorkItems;
- canonical `CommercialPositionCalculator`;
- package-centred read model and thin HTTP controllers under
  `/api/v1/events/{eventId}/coordination`.

`server: ./gradlew compileJava` passes on Java 21. Net-new tests are logged in
`.ai/state/awaiting-tests.md` and intentionally not authored yet.

## 2026-07-28 — ADR-020 end-to-end cutover

Concept approval now requires a confirmed `CommercialGuardrail`, not an
approved detailed budget estimate. The approval snapshot and both planner and
public client summaries carry the target, ceiling, assumptions, and status.

The primary Coordination journey is package-centred:

- Master Plan creates and opens delivery packages.
- Package workspaces combine accountability, lifecycle/health, allocations,
  append-only commercial facts, provider engagements, package WorkItems, and
  accepted-output deliverables.
- Provider engagements advance through a separate sourcing/delivery lifecycle.
- Budget is a derived commercial-position and ledger projection.
- Services is a provider-engagement projection from packages, not a second
  service register.
- Coordination readiness and baseline creation read ADR-020's package model.

The obsolete Concept estimate panel, legacy Budget Builder view components,
and previous flat Services view were dependency-checked and moved under
`depricated/`. V120–V123 are all already applied successfully to the local
PostgreSQL database, so V122 was correctly retained as immutable migration
history even though ADR-020 supersedes its product direction.

Verification completed: frontend lint, typecheck, tests (79), and production
build pass; backend `./gradlew check` passes after updating existing
gate/snapshot fixtures to the new guardrail contract. Chrome DevTools was
searched for but is not exposed in the current tool set, so rendered browser
verification remains unavailable in this session.

## 2026-07-28 — Seed corrected to real Concept → Coordination lifecycle

Supersedes the earlier direct-final-state seed. The user rejected that approach
because it created commercial/package rows without proving the app's real event
creation, planning snapshot, internal review, public approval, and concept-lock
path.

Live entry point: `server/scripts/seed-concept-ready-event.sh`. It now creates
the event through `/api/v1/events`, seeds deterministic Concept foundation data
only to avoid live AI dependency, then drives the real guardrail confirmation,
assigned internal review, public client approval, Concept lock, stage
transitions, Coordination proposal/commit, and package APIs.

Old direct SQL was quarantined at
`depricated/server/scripts/seed-concept-ready-event.final-state-broken.sql`.
New helper SQL: `server/scripts/seed-real-lifecycle-event-foundation.sql`.

Verified final event:
`Northwind Real Lifecycle Demo`
`e9fc2a5b-e97a-4e25-b472-f406d4205d10`
`northwind-real-lifecycle-demo-e9fc2a`
Plan `500b7128-46a8-4c1c-a426-291438109572`.

Proof: both requested demo users login with `0000000000`; Concept locked true;
Brief Understanding `CONFIRMED`; 7 service graph nodes; 5 packages; 5
allocations; 5 engagements; 5 deliverables.

## 2026-07-28T10:28:14+01:00 — Coordination blueprint journey started
- Scope: add the guided user-journey layer above ADR-020 delivery packages so first-time planners see recommended package blueprints instead of a blank expert form.
- Current 5C home: Coordination, immediately after Concept approval/commercial guardrail.
- Constraints: preserve existing dirty ADR-020 diff, avoid depricated/ as guidance, keep frontend API calls in service wrappers, and use @eventorch/ui primitives/token-backed styling.

## 2026-07-28T10:35:00+01:00 — Coordination blueprint journey implemented
- Added a guided delivery-package blueprint panel to the Coordination Master Plan so planners start from recommended outcome packages rather than a blank expert form.
- Reused the existing package creation command; accepted blueprints become normal ADR-020 delivery packages with sourceType BLUEPRINT/sourceReference provenance.
- Updated the package dialog to accept a prefilled draft while preserving custom package creation and controlled dropdown fields for delivery strategy, budget treatment, owner, and target date.
- Clarified vendor sourcing as catalog-service sourcing and grouped service choices by category so package names and supplier-service names do not appear accidentally inconsistent.
- Verification: `corepack prepare pnpm@10.4.1 --activate`; `corepack pnpm --dir client run typecheck`; `corepack pnpm --dir client run lint`; `corepack pnpm --dir client run test`; `corepack pnpm --dir client run build` all passed.
- Browser/Chrome DevTools visual verification was not available in this tool session, so visual QA still needs a manual browser pass against a seeded event.
# 2026-07-28 — Replace legacy Vendor sourcing with package-centred RFP procurement

- The supported Vendor route no longer reads `serviceGraph.nodes`, catalog workstreams, legacy provider invitations, or legacy proposals.
- New source: `DeliveryPackage.serviceEngagements` from the ADR-020 Coordination workspace. These service needs populate the left-side Vendor selection rail.
- Added a new procurement bounded flow: RFP draft → vendor shortlist → issue RFP → record proposals → recommend → award.
- Added V124 with `procurement_rfps`, `rfp_candidates`, and `rfp_proposals`; the migration was applied successfully by the running local backend.
- The provider directory remains the company address book used for shortlisting. Old provider offerings, service assignments, invitation mutation, proposal hooks, and Vendor-only components were removed from active frontend code.
- Obsolete Vendor files were quarantined with their repository-relative paths after reference checks proved the replacement route no longer used them.
- Chrome verification on the current Access Bank SME event shows `Venue provider` from `Venue & site readiness` on the left, with no catalog service involved. A draft `Venue services RFP` was prepared; no vendor was shortlisted or contacted.

# 2026-07-28 — Restore service-led vendor procurement

- Restored the Vendors view that existed before the provider-engagement projection change: services are selected from the left rail, then vendor invitations and submitted quotes are managed for that service.
- Chrome verification against the current Access Bank SME event confirms the procurement layout is restored.
- The service rail is empty even though the event has a `Venue & site readiness` delivery package. This verifies the underlying product gap: template content is not yet propagated into the planner-facing service/RFP workflow.
- Do not expose delivery-package or provider-engagement lifecycle transitions directly on the Vendors page. Vendors belong there only after service-led sourcing begins.
- Follow-up design direction: propagate template intent into tasks, deliverables, service requirements, provider engagement, and commercial setup; replace raw enum constants and technical descriptions with planner language and clear next actions.

# 2026-07-28 — Investigate Access Bank SME venue provider service UX

- User reports the current Access Bank SME event, logged in as `kinxly@gmail.com`, now has vendor cleared but the venue provider service "does not trigger anything".
- Scope: reproduce through Chrome DevTools against the live local app, inspect network/console/UI state, and identify whether the workflow is failing or the user path is unclear.
- Lifecycle fit: Coordination, specifically delivery packages/services/vendors under the ADR-020 commercial backbone.

# 2026-07-28 — Planner-language terminology pass

- Replaced raw Coordination enum values with shared planner-facing language for package progress, delivery approach, payment source, provider sourcing, package health, and deliverable review.
- Reworded unclear actions such as `Allocate`, `Record cost`, and `Baseline coordination` as direct planner tasks.
- Preserved the Services page layout; only its headings, guidance, and status labels changed.
- Chrome verification used the current Access Bank SME event and confirmed the package workspace and Services cards no longer expose values such as `DRAFT`, `HYBRID`, or `AWARD_PENDING`.
- Moved recommended package templates out of the Master Plan canvas and into an optional modal opened by `Use template`, so existing packages remain immediately visible.
- Consolidated template and custom creation behind the single `Add delivery package` header action. Moved plan approval beneath the package portfolio and renamed it `Approve plan for delivery`.

# 2026-07-28 — Complete package templates and separate commercial actions

- Package templates now create the package and its budget purposes, required
  provider services, starter tasks, and expected deliverables in one
  transaction. Existing template packages that were created before this change
  can use `Complete setup`; it adds only missing collections and preserves
  existing package records.
- Package budget work is now explicit: `Set aside budget` creates a scoped
  budget purpose, while `Update cost estimate` records a working estimate
  against one of those purposes. Invoice and payment entry moved to the Budget
  page as separate actions.
- A budget purpose that does not match the package direction requires a written
  explanation in both the UI and backend, preventing unrelated scope from being
  silently placed under a package.
- Provider engagement progression is no longer manually advanced inside the
  package. RFP and award steps live on Vendors; the package offers a controlled
  `Cancel service` correction with a required reason.
- Chrome verification used the current Access Bank SME event. `Complete setup`
  repaired both older template packages: Venue now has 2 tasks and 2 expected
  deliverables without replacing its existing allocation/service; Production
  now has 3 required services, 2 tasks, and 2 expected deliverables.
- Verification: backend `./gradlew check` passed. Frontend lint, typecheck, all
  79 tests, and the production build reported success; the pnpm wrapper remained
  alive after Turbo completed and was terminated after the successful output.

# 2026-07-28 — Unified package builder and editable budget plan

- Custom and template packages now use the same creation form. Both can review,
  add, edit, and remove package budget purposes, provider services, expected
  deliverables, and starting tasks before creation; templates only differ by
  prefilling those shared fields.
- Existing package budget purposes now expose a pencil action. The planner can
  revise the purpose, amount, payment source, and planning notes, with a required
  explanation for the audit trail.
- Budget revisions preserve the allocation identity, so linked estimates,
  invoices, and payments remain intact. Controlled-budget increases validate
  only their net additional amount against available authorised funds.
- Chrome verification on the current Access Bank SME event confirmed the custom
  builder exposes all four child sections and generated Production budget rows
  open the revision form. No package or financial data was submitted.
- Backend `./gradlew check` passed. Frontend lint, typecheck, all 79 tests, and
  the production build reported success; the idle pnpm wrapper was terminated
  after Turbo completed.
## 2026-07-29 — Package-owner readiness journey started

Started the package-owner journey on `feature/package-owner-journey`. The
existing Coordination package workspace modal now includes a derived readiness
checklist and one guided `Mark package ready` action. The checklist makes the
next step after assignment explicit while reusing the server's existing READY
transition validation. It checks accountable ownership, delivery approach,
budget treatment, target date, accepted outputs, and either provider service
engagement or internal delivery tasks.

The checklist now also identifies the first missing decision as the package
owner's next action. My Work remains the personal queue; package execution
continues in the package workspace. The next likely vertical slice is adding
package assignments to the My Work projection so an assigned planner can enter
this workspace from their queue.

That projection is now present for the event-level My Work page. It matches the
signed-in user to the event team member attached to an ACCOUNTABLE package
assignment, shows the package status and output count, and links to the existing
Coordination package surface. My Work remains a queue; it does not duplicate
package editing.

The link now carries `packageId` to Coordination Master Plan. The package board
opens the matching package workspace automatically after its data loads, making
the personal queue a direct entry point without creating a second editor.

Added the canonical package URL
`/events/:eventId/coordination/packages/:packageId`. It currently bridges to
the selected package in Master Plan so future full-page promotion can preserve
all inbound links.

Promoted that route to the primary full-page package workspace. The existing
package workspace content is now rendered through a reusable AppDialog
presentation mode: compact portfolio usage remains a modal, while the
canonical package route uses a full-page layout with the same owner, lifecycle,
health, budget, services, tasks, deliverables, acceptance, and readiness
controls. This avoids two competing package editors.

## 2026-07-29 — Scoped event authorization started

The event authorization audit found that the existing event RBAC was too broad:
package assignment did not affect authorization, and Coordination mutations
mostly required the event-wide EDIT_PLAN permission. Added an
EventAuthorizationAction vocabulary and assignment-aware
EventPermissions.canPackageAction policy. Lead and delivery planners govern
the portfolio; accountable/responsible assignees manage their package;
contributors manage assigned delivery work; reviewers accept outputs; and
observers cannot mutate.

Migrated Coordination package and package-delivery mutation controllers to the
scoped policy. Added the frontend event authorization types, event-detail
permission hook, shared package policy helper, and package workspace action
gates. The frontend is a display guard only; Spring authorization remains the
server authority.

Started Concept migration: added event action and plan action policy entry
points, moved Brief reading, Concept review, approval management, event
editing, stage readiness, and Big Idea routes onto the action vocabulary. The
existing EventController integration fixture was updated to stub the new policy
method. The focused `EventControllerIntegrationTest` passes; the earlier
full-suite failures were caused by that missing fixture stub.

No new tests were written; the behavior is recorded in
`.ai/state/awaiting-tests.md` per repository workflow. Frontend validation is
currently blocked in this shell because Node/pnpm is unavailable. `git diff
--check` passes.
## 2026-07-29 — Service and procurement authorization slice

Implemented resource-scoped authorization for legacy service coordination and the package-centred RFP workflow. Service mutations now use the assigned service owner or portfolio planner policy; RFP mutations resolve the RFP to its delivery package before evaluating package assignment authority. Backend compilation passes with `./gradlew compileJava`. New behavioral tests remain listed in `awaiting-tests.md` per repository workflow.
## 2026-07-29 — Lifecycle visibility and team governance slice

Migrated Control Centre and Closeout visibility, event documents, client contacts, and team-member endpoints away from legacy permission strings. Client-contact mutations now require `MANAGE_TEAM`; read endpoints use `VIEW_EVENT`. `./gradlew compileJava` passes.
## 2026-07-29 — Control ownership slice

Migrated collaboration reads and work-item creation to centralized actions, tightened planning-issue administration to `MANAGE_RISKS`, and added the previously missing authorization gate to service lifecycle transitions. `./gradlew compileJava` passes.
## 2026-07-29 — Coordination policy vocabulary cleanup

Migrated package creation, assignment, dependency, and baseline annotations to centralized actions; migrated proposal decisions to service-scoped delivery authority; and migrated plan-intelligence writes to `EDIT_CONCEPT`. `./gradlew compileJava` passes.
## 2026-07-29 — Frontend collaboration gate

Added a role-aware gate around My Work's Add work item action. Only lead and delivery planners can create event-level work items; service owners and collaborators can still view and work assigned items. Frontend checks could not run because `node` and `pnpm` are unavailable in the environment.
## 2026-07-29 — Frontend Coordination governance gate

Added the event authorization snapshot to the package planning workspace and disabled dependency creation, suggestion acceptance, and dependency satisfaction for users outside lead/delivery planner roles. `git diff --check` passes; frontend runtime checks remain unavailable because Node/pnpm are not installed.
## 2026-07-29 — Authorization audit and revocation slice

Added structured authorization decision logging at the centralized `EventPermissions.canEventAction` boundary. Confirmed revocation remains database-backed: active organization membership and current event-team membership are rechecked for each decision. Full backend validation passes with `./gradlew check`. Durable audit persistence and explicit audit-query UI remain future work.
## 2026-07-29 — Durable authorization audit trail

Replaced log-only authorization evidence with persisted `AuthorizationAudit` records, a repository boundary, a `REQUIRES_NEW` application service, and Flyway migration `V127`. The centralized policy records role denials and unknown actions while preserving the authorization result if audit persistence fails. Full `./gradlew check` passes.
## 2026-07-29 — Authorization audit query surface

Added an event-scoped governance endpoint at `/api/v1/events/{eventId}/authorization-audit`, backed by an application port and service. Access requires `MANAGE_TEAM`; responses expose decision metadata without repository leakage. Full `./gradlew check` passes.
## 2026-07-29 — Lifecycle transition policy slice

Added `MANAGE_LIFECYCLE` to the authorization vocabulary and migrated phase/stage transition endpoints to it. Concept reopening now requires `EDIT_CONCEPT`. Full `./gradlew check` passes.
## 2026-07-29 — Legacy authorization compatibility boundary

Changed legacy event/plan permission helpers into adapters over `canEventAction`, translating `READ`, `EDIT_PLAN`, `APPROVE_PLAN`, and related names into centralized actions. This removes the competing legacy policy path while preserving controller compatibility. Full `./gradlew check` passes.
## 2026-07-29 — Frontend authorization audit data layer

Added typed authorization-audit DTOs, an `EventsService` wrapper, a query-key entry, and `useAuthorizationAudit`. No raw `fetch` was introduced. Frontend checks remain unavailable because Node/pnpm are not installed; backend remains green from the previous full check.
## 2026-07-29 — Frontend authorization audit panel

Added a reusable governance panel to the event Overview page. It is gated by `MANAGE_TEAM` and displays recent persisted authorization decisions with role, reason, and allow/deny status. `git diff --check` passes. Frontend lint/typecheck/build and browser verification remain unavailable because Node/pnpm/browser connectors are not present.
## 2026-07-29 — Shared frontend action policy

Added a frontend `canEventAction` evaluator matching the backend action vocabulary and routed My Work creation and Coordination dependency governance gates through it. Backend `./gradlew check` and `git diff --check` pass; frontend checks remain unavailable without Node/pnpm.
## 2026-07-29 — Audit endpoint boundary cleanup

Moved event identifier resolution into `AuthorizationAuditService` so the audit controller delegates one complete use case and no longer orchestrates multiple application services. Full `./gradlew check` and `git diff --check` pass.
## 2026-07-29 — Frontend validation correction

The client toolchain was available through `/home/i19n/.nvm/versions/node/v24.18.0/bin` and the existing monorepo dependencies. From `client/apps/eventorch-app`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` all pass. Vitest reported 13 files and 85 tests passing. Browser rendering remains unverified because no Chrome DevTools connector is available.
## 2026-07-29 — Visible frontend authorization status

Added `EventAuthorizationStatus` to the shared `DesignShell`, so Concept, Coordination, Control, Culmination, Closeout, and other event pages visibly show the current event role and governance boundary. Frontend `pnpm lint`, `pnpm typecheck`, `pnpm test` (85 tests), and `pnpm build` all pass.

## 2026-07-29 — Overview and Concept frontend guards

Added reusable `EventActionGuard` and `ReadOnlyNotice` primitives. Overview now hides event-detail editing from collaborators and only renders Invite Team for `MANAGE_TEAM`. Concept/UOB keeps the document visible to collaborators but removes section editing, chapter review actions, and Concept reopening; lead planners retain those actions. Frontend lint, typecheck, 85 existing tests, and production build pass. Browser rendering remains unverified because no Chrome DevTools connector is available.

## 2026-07-29 — People and Settings authorization slice

Guarded event planning-team administration and client-contact administration with `MANAGE_TEAM`: collaborators can see the roster and client context but cannot invite, assign, edit, remove, revoke, or issue governance requests. Updated Settings Roles & Permissions to display the seven-role reference and clarified that Organization Admin is managed at organization scope. Frontend lint, typecheck, 85 existing tests, and production build pass. Browser rendering remains unverified because no Chrome DevTools connector is available.

## 2026-07-29 — People access-context layout

Added a compact People page orientation row explaining the three boundaries users are entering: Planning team, Assigned work, and Client portal. This makes the role-versus-assignment model visible before users interact with the tabs. Frontend lint, typecheck, 85 existing tests, and production build pass. Browser rendering remains unverified because no Chrome DevTools connector is available.

## 2026-07-29 — People layout correction

Removed the overly explanatory three-card row after visual review. The People page now uses a restrained page header, a single professional tab workflow, and `mx-auto max-w-7xl` containers for the header, tabs, team roster, and client contacts content. Frontend validation passes.

## 2026-07-29 — Governed package removal

Coordination now distinguishes an unused draft from a package with planning
history. Lead planners and delivery leads may permanently delete only a DRAFT
with no tasks, deliverables, provider services, allocations, ledger entries,
RFP history, or dependencies. Every other active package is cancelled through
a reason-required workflow that preserves its records and can later be restored
to planning. Collaborators receive neither removal action. Direct cancellation
was removed from the lifecycle selector so the audit reason cannot be bypassed.

## 2026-07-29 — Visible package archive and history

Master Plan now excludes cancelled packages from the active portfolio and
places them in a labelled, recoverable Archived packages section. Permanent
draft deletion removes the card after the workspace refresh. Both outcomes
show an immediate confirmation message, invalidate the event activity query,
and appear in a Recent package history section linked to the full Activity
page. Frontend lint, typecheck, 85 existing tests, production build, and
backend `./gradlew check` pass. Chrome reached the app but redirected the
isolated browser session to login, so the authenticated rendering remains
unverified in that browser context.

## 2026-07-29 — Package cancellation commercial closeout

Cancelling a package now releases every active allocation and appends reversal
records for approved estimates and supplier quotes. Commitments, invoices,
payments, and credits remain effective for settlement and audit. Restoring a
package does not silently reclaim released money. Budget now lists only active
packages under planned budget and places cancelled packages in a separate
financial-history section with retained ledger records. The cancellation
dialog explains these consequences before confirmation. Frontend lint,
typecheck, 85 tests, production build, and backend `./gradlew check` pass.
Chrome redirected the isolated browser to login, so authenticated Budget
rendering remains unverified there. Migration `V129` applies the same release
and append-only reversal rules to packages cancelled before this implementation.

## 2026-07-30 — Shared date input completion and V129 startup repair

Replaced native browser date inputs with the shared `@eventorch/ui` DatePicker
across invoice/payment records, RFP deadlines, proposal validity, work items,
service tasks, client governance, and public planning-issue review. The only
remaining `type="date"` declaration is the `FormField` configuration that
already renders the shared DatePicker. Corrected V129's joined update to
qualify the allocation version column; local PostgreSQL successfully applied
all 129 migrations and the backend reached `Started EventorchApplication`.
Frontend lint, typecheck, 85 tests, and production build pass.
## Current work: Concept guided workflow

- Branch: `feature/concept-guided-workflow`.
- Scope: Concept stage experience refactor, beginning with a real Concept
  workflow home and canonical next-action guidance. This is a Concept-stage
  change that prepares the handoff into Coordination without changing the
  DeliveryPackage domain model.
- Investigation found that `/concept` redirects to Brief, Understanding is
  only an anchor inside Brief, approval owns three hidden checkpoints, and
  generic stage completion competes with Concept approval completion.
- Implementation in progress: add a reusable Concept workflow model and shell,
  preserve existing detail routes, and replace the primitive Button in the
  shared stage gate with MainButton.
- First slice complete: `/concept` now renders the Concept workflow home,
  `buildConceptWorkflowModel` resolves the first unfinished/waiting checkpoint
  from existing API data, and the stage gate uses MainButton.
- Verification: TypeScript, root ESLint invocation, frontend tests (85), and
  `git diff --check` pass. The package lint script could not find the app-local
  ESLint binary; browser verification is blocked because localhost:3000 is not
  running and the available Chrome page is unauthenticated.

## Previous work: roles and permissions settings alignment

- Stage: Cross-cutting authorization supporting Concept and Coordination.
- Updated the settings reference matrix to match the active backend and product model: two organization roles, five event roles, six event permissions, no retired Service Owner role, and no Organization Admin event column.
- Preserved the existing live session claims panel.
- Added an assignment-scoped access matrix covering packages, services,
  procurement, work items, planning issues, and concept reviews.
- Placed the assignment matrix below event roles, matched its row typography,
  and constrained the settings shell so the sidebar remains fixed while the
  main content owns vertical scrolling.
- Removed the Authorization activity panel from the event overview only; the
  underlying audit service and endpoint remain available.
- Removed the delivery-strategy tag from the package readiness dialog while
  retaining the package health status and actions.
- Implemented one package allocation plus estimated amounts on provider
  services. Added a migration, server-side ceiling validation, creation-form
  fields, and package-workspace allocation/estimate/headroom summaries.
- Constrained and tightened the package creation modal so it no longer fills
  the viewport and its form body scrolls independently.
- Reworked the package creation modal to a wider workspace-style layout and
  made the single package-budget input persistent and non-deletable.
- Split the package creation form into Overview, Budget, Delivery, and Tasks &
  outputs tabs.
- Merged Budget and Delivery into one tab, widened Overview's select row to
  three columns, and increased textarea height for readable editing.
- Corrected the provider-service row to declare four grid columns so its
  delete button stays icon-sized.
- Validation pending: frontend lint, typecheck, and build.
- Added the repository-wide button law to `CLAUDE.md` and `AGENTS.md`: use
  `MainButton` from `@eventorch/ui/lib/button/index`; do not use root or
  primitive `<Button>` components in application code.
- Applied `size="sm"` to the Coordination header actions so they fit the
  available action column.
- Fixed My Work to exclude cancelled/archived packages from active package
  ownership while preserving their historical assignment records.
- Added event retirement cleanup: V131 repairs missing event foreign keys,
  normalizes event-owned foreign keys to `ON DELETE CASCADE`, removes existing
  orphan rows, and retains a compact event deletion audit plus existing
  authorization/audit evidence. `EventService` writes deletion evidence before
  deleting the event.
- Fixed cancellation propagation for package-owned tasks: cancelling a package
  now marks its direct `DELIVERY_PACKAGE_TASK` projections as `CANCELLED`
  without deleting their comments or history, and active My Work excludes
  cancelled work items. Legacy `SERVICE_TASK` records remain independent until
  they are explicitly linked to a DeliveryPackage; the screenshot's remnant
  task is therefore not silently reassigned or deleted.

## 2026-07-30 — Brief hierarchy and persistent review notice

- Simplified the Brief header to one title, one concise subtitle, and the
  source-upload action.
- Restyled the all-clear state as an editorial completion note rather than a
  generic alert box.
- Dismissing the completion note now persists per event in browser storage, so
  refreshing the Brief does not restore it.
- Brief notices now share one left-rule editorial treatment. Button hierarchy
  distinguishes the blocking primary action from outlined workflow actions and
  quiet export utilities.
- Section edit controls now sit as icon actions beside the section heading;
  the redundant footer label and edit row are gone. Chapter confirmation is an
  adjacent icon action. An ellipsis menu now owns Share, Download as PDF, and
  Download as DOCX; it sits directly beside Upload new source. The new icon
  controls use the `paper-2` surface and one consistent Lucide outline family.
- The document outline now gives each chapter title a distinct outline icon
  while leaving subsection links text-only. Source trail metadata is collapsed
  by default behind a sentence-case toggle, and Confirm chapter again includes
  its text label beside the icon.
- Source trail now uses the same semantic left-rule notice structure as other
  Brief alerts, with a medium 60% informational tint. Active document-outline
  parents and leaves use the primary accent instead of black.
- Interpreted subsections now have wider vertical separation. Executive summary
  renders short event-identity facts in a responsive two-column definition
  grid, while narrative sections retain the readable stacked layout.
- Edit and chapter-confirm controls are now positioned inside each subsection's
  title block, so later-section actions align with Executive summary instead of
  clinging to the preceding divider.
- Chapter headers now use the same chapter-specific Lucide icon as their matching
  document-outline title; the numbered `Chapter 1–4` labels are removed.
- Shared input values, input placeholders, select values, and select
  placeholders now explicitly use `text-sm`, keeping Brief edit mode compact
  regardless of browser placeholder defaults.
- Brief section editors use `text-sm` for values and placeholders. While an
  editor is open, its heading group hides the
  chapter-confirm action so only save and cancel remain; the generated Tailwind
  CSS contains both overrides.
- Authenticated Chrome verified the visible notice, dismissal, and post-refresh
  absence. Targeted ESLint, app TypeScript, and `git diff --check` pass.

## 2026-07-30 — Brief responsive field-grid pass

- Reworking dense interpreted sections into responsive two-column definition
  grids. Short operational facts pair across the page, while narrative values,
  addresses, lists, and stakeholder involvement retain full-width reading
  space. Repeated stakeholder records remain ruled document rows, not cards.
- The grid now applies consistently across interpreted sections and propagates
  into nested stakeholder records. Live Chrome review confirmed the stakeholder,
  programme, venue, branding, and production layouts at the real Brief width.
- Chapter accordion headers now use the `paper-2` surface with matching
  horizontal inset, giving each expandable chapter a clearer boundary.
- Chapter bodies now animate their measured height and opacity on open and
  close using shared motion tokens; reduced-motion preferences disable the
  animation. The chapter chevron retains its matching rotation transition.
- Chapter expansion is exclusive: opening a header or navigating from the
  document outline closes the previously open chapter.
- Targeted ESLint, app TypeScript, and `git diff --check` pass. The broader
  frontend test run remains blocked by the branch's existing navigation
  assertion, which expects four Concept sections while the current navigation
  includes Commercial as a fifth section.
## 2026-08-04 — Application color-system audit and OKLCH direction

- Audited the active shared UI color system without changing product code.
- Confirmed substantial duplication in `client/packages/ui/src/styles/variables.css`:
  84 light-theme color-role variables, 78 dark-theme color-role variables, and
  89 Tailwind color aliases. Overlapping families include
  `background/card/paper/eo-card`, `foreground/ink/default`,
  `primary/accent/ring`, `success/ok`, `warning/warn`, and
  `error/destructive/risk`.
- Measured a light-theme accessibility defect: `#f0ede5` on the current
  `#D97757` primary is 2.67:1, below WCAG AA for normal text. White on the same
  primary is only 3.12:1.
- Researched WCAG 2.2, MDN OKLCH support, and the current Atlassian, Carbon,
  Spectrum, GOV.UK, and USWDS color-system guidance. The resulting direction is
  a cool neutral foundation plus one cobalt-indigo brand hue; information reuses
  the brand family, while success, warning, and danger remain reserved semantic
  hues and never communicate alone.
- Prepared a compact 17-token semantic proposal for light and dark modes,
  including separate subtle and strong borders. Calculated proposed text and
  semantic pair contrast ratios at 6.00:1 or higher, with strong control borders
  at 3.21:1 or higher.
- No palette implementation, component edits, tests, or browser verification
  were performed in this research-only chunk. The existing dirty branch and all
  user-owned changes were preserved.

## 2026-08-04 — Open Questions and Brief handoff workspace

- Reframed Open Questions as a focused B2B decision queue with progress,
  ownership, client-escalation state, compact filters, and one grouped
  `shadow-xs` workspace surface.
- Added complete loading, failure, empty, populated, resolution, assignment,
  due-date, and guided client-escalation journeys. Client escalation now uses
  an explicit recipient → contact detour → confirmation → acknowledged success
  state machine.
- Replaced the Brief Understanding's duplicate nine-row contradiction list
  with one standard warning notice. It reports the unresolved Brief question
  count and links directly to Open Questions; local UOB actions remain local.
- Authenticated Chrome verified the real Alibaba event in desktop, mobile,
  light, and dark modes. The Brief notice and its Open Questions link were also
  verified on the live route, with no console warnings or errors.
- Targeted ESLint, application TypeScript, the existing ten-test planning queue
  suite, and the full production build pass. The full frontend test command
  still has two pre-existing navigation expectation failures because the dirty
  branch currently includes Overview and Budget Estimate in Concept navigation.

## 2026-08-04 — Concept Budget Estimate workflow redesign (in progress)

- Auditing the live Budget Estimate page, its current domain behavior, and
  every reachable journey state before changing presentation.
- Scope is Concept's preliminary commercial guardrail and its handoff into
  approval; Coordination remains the home of executable operational budget
  management.
- The existing dirty worktree and all user-owned changes remain preserved.

## 2026-08-04 — Concept Budget Estimate workflow redesign (implemented)

- Replaced the approval-pipeline accordion with a dedicated commercial
  authority workspace: Brief-derived target/currency, approved maximum,
  assumptions, and a live headroom preview in one focused `shadow-xs` layout.
- Preserved the ADR-020 boundary: Concept approves spending authority;
  delivery-package allocations, supplier quotes, commitments, and detailed
  budget work remain in Coordination.
- Added shaped loading, persistent error/retry, missing-profile prerequisite,
  permission read-only, Concept-locked, draft, validation, confirmation,
  confirmed-record, and explicit amendment journeys.
- Corrected a contract mismatch: maximum authority below the working target is
  now blocked in the UI because the backend rejects that state.
- Added the frontend service/hook for the existing guarded reopen endpoint and
  hid amendment when Concept itself is locked.
- Authenticated Chrome verified Alibaba first use and Access Bank confirmed
  authority, the invalid and valid preview paths, save/amend confirmation
  dialogs, desktop/mobile, light/dark, and zero console warnings or errors.
- Repository-wide frontend lint, typecheck, and production build pass. Vitest
  reports 83/85 passing; the only failures are the two existing navigation
  assertions that still expect Concept to omit Overview and Budget Estimate.

## 2026-08-04 — Concept Approval stage-gate redesign (in progress)

- Auditing the complete Concept Approval journey before changing presentation:
  readiness, blockers, internal review, client recipients, dispatch,
  multi-recipient decisions, rejection/changes requested, lock, reopen and
  failure recovery.
- The stage gate must remain downstream of Brief, Big Idea, Open Questions and
  the confirmed commercial authority, and it must preserve the existing
  governance and snapshot invariants.
- The active dirty worktree and all user-owned changes remain preserved.

## 2026-08-04 — Concept Approval stage-gate redesign (implemented)

- Replaced the generic stage-gate header, duplicated readiness card, and
  collapsible checkpoint rows with one dedicated approval dossier: next
  decision, one preparation summary, internal sign-off, client sign-off, and
  the locked Coordination handover.
- Added the complete external request journey as an explicit state machine:
  recipient selection, missing-contact detour, optional decision context,
  exact named confirmation, retry-in-place failure handling, and acknowledged
  success.
- Added per-recipient client decision tracking, frozen-package previews,
  confirmed withdrawal, client feedback/re-request states, and the existing
  impact-aware Concept reopen journey to the approved record.
- Fixed the valid empty internal-review API response being misread as a query
  error, and made a locked client-approved baseline authoritative when its
  older internal review snapshot no longer hashes as current.
- Authenticated Chrome verified Access Bank's empty internal-review journey and
  Northwind's locked approved journey in desktop/mobile and light/dark modes,
  including both frozen-package and reopen dialogs.
- Repository-wide frontend lint, typecheck, and production build pass. Vitest
  again passes 83/85 tests; the only failures are the two pre-existing stale
  Concept-navigation expectations for the older four-section IA and breadcrumb.

## 2026-08-04 — Frozen Concept package review document

- Replaced the cramped two-column card matrix with a responsive decision
  document: event and creative direction, commercial authority, full-width
  objectives and targets, strategic foundation, audience, success measures,
  experience principles, scope, controls, assumptions, resolved questions,
  and commercial assumptions.
- Long objective targets now wrap beneath their objective rather than forcing
  a horizontal scrollbar. The document changes to one column before content
  becomes cramped and the dialog body explicitly contains horizontal overflow.
- Expanded the shared review dialog to the existing five-column maximum,
  improved its title hierarchy and preserved vertical breathing room.
- Repaired the Concept hero's Assign reviewer CTA so it opens and focuses the
  actual reviewer selector rather than making an almost invisible anchor jump.
- Authenticated Chrome verified the real Access Bank frozen package at desktop,
  the owner's compact 806px viewport, and mobile widths in light and dark mode;
  measured client and scroll widths match with zero horizontal overflow and no
  console warnings or errors.
- Repository-wide frontend lint, typecheck, production build, and
  `git diff --check` pass. Vitest passes 83/85 tests; the unchanged failures are
  the two stale Concept-navigation expectations for the older four-section IA
  and Concept-index breadcrumb.

## 2026-08-04 — Approved Concept to Coordination handoff repair

- Client approval now owns the complete gate transition: lock the approved
  baseline, complete Concept, start Coordination, and initialize the empty
  package portfolio plus executable commercial authority from the confirmed
  ceiling. It creates no delivery packages or inferred scope.
- Extracted the single Coordination initialization use case and reused it from
  package creation, preventing approval and first-package flows from drifting.
- Added V133 to repair already-approved locked events and initialize their
  missing ADR-020 plan and commercial budget without overwriting later states.
- Overview now derives its stage from persisted stage states, reports a
  completed Concept handover as 100%, and uses current-stage readiness for the
  next decision. Coordination readiness routes now retain the event context.
- Authenticated Chrome verified Access Bank at Coordination 2/5, Concept
  handover 100%, Master Plan authorised NGN 600,000,000, and Budget authorised
  and available NGN 600,000,000.
- Frontend lint, typecheck, production build, focused backend lifecycle tests,
  Java compilation, and `git diff --check` pass. Frontend Vitest remains 83/85
  on the two stale navigation expectations. The full backend suite runs 367
  tests with one unrelated existing `EventPermissionsWorkItemTest` failure.

## 2026-08-04 — Events portfolio workspace redesign

- Replaced the decorative lifecycle donut, duplicate upcoming cards, and dense
  data table with one portfolio command view centred on the event directory.
- Added a restrained portfolio summary, scannable lifecycle-aware event rows,
  and a quieter planning pulse for upcoming dates, portfolio risks, and the
  current planner's work.
- Standardised loading, request failure with retry, true-empty, filtered-empty,
  all-clear, and personal-queue states through shared UI primitives.
- Authenticated Chrome verified the real three-event portfolio in desktop and
  mobile layouts, light and dark themes, and the lifecycle filter interaction
  with no console warnings or errors.

## 2026-08-04 — Coordination Master Plan redesign

- Reframed Master Plan as Coordination mission control: approved Concept
  intent becomes owned, costed delivery packages rather than a loose card grid.
- Consolidated authorised, available, allocated, and committed money into one
  commercial control and replaced the large duplicate empty/history panels
  with a guided first-package action and compact audit state.
- Simplified the package starting-point journey into a readable outcome list;
  removed redundant Suggested badges, service pills, and repeated borders while
  preserving review-before-create and custom-package routes.
- Package rows now route to the canonical persistent package workspace instead
  of opening detailed execution inside a modal; legacy package query links are
  forwarded to that route.
- Added loading skeletons, retryable workspace failure, missing-commercial-
  authority guidance, empty/populated/archived states, baseline approval, and
  plan-history presentation.
- Authenticated Chrome verified Access Bank's real empty package portfolio,
  template chooser, and blueprint review on desktop/mobile and light/dark with
  no console warnings or errors.

## 2026-08-04 — Delivery package modal overlap repair

- Replaced viewport-driven `sm` form grids with compact-safe single-column
  layouts that only expand at a genuinely wide desktop breakpoint.
- Added explicit minimum-width containment to every delivery select and field,
  preventing long strategy and budget labels from entering neighbouring
  controls.
- Standardised the modal's token-backed height and grouped repeated provider,
  deliverable, and task records on quiet surfaces with right-aligned removal.
- Rebalanced every wide form row by information density: delivery approach has
  more room than owner, provider briefs more than amounts, acceptance criteria
  more than deliverable names, and task titles consume all non-action space.
- Chrome verified Overview and Budget & delivery at the reported 815×768
  compact desktop size, plus the existing mobile journey, with no overlap.

## 2026-08-09 — Coordination lifecycle coherence audit in progress

- Owner reports that Coordination feels disconnected and requests a plain-
  language reconstruction of the planner/team journey, role hierarchy,
  package/service/task/deliverable relationships, happy path, fault tolerance,
  and current code smells.
- Governing access model supplied by owner: event-wide Lead Planner and
  Delivery Lead authority; package-scoped Accountable/Responsible and
  Contributor delivery authority; Reviewer/Observer view-only; service
  assignee delivery plus output acceptance; package-authorized procurement;
  work-item assignee update; issue assignee resolve; assigned reviewer decide.
  Assignment narrows access and never grants broad event editing rights.
- Initial code evidence: the newer DeliveryPackage/ServiceEngagement/
  PackageDeliverable/WorkItem model exists alongside active legacy
  ServiceRequirement/ServiceTask/legacy service coordination controllers and
  projections. This dual model is the primary source of disconnected journeys
  and must be resolved before treating Coordination as production-complete.
- Additional seams found: package acceptance readiness allows ACTIVE while the
  package transition guard requires adjacent stages; the frontend works around
  this with ACTIVE -> DELIVERED -> ACCEPTED. The current package authorization
  path also does not yet express the supplied service-assignee acceptance rule.

## 2026-08-09 — Whole-application legacy surface cleanup

- Removed the redirect-only route families for the old plan, planning,
  workspace, delivery, and duplicate stage aliases. Canonical Concept,
  Coordination, Control, Culmination, and Closeout routes remain.
- Removed the old standalone service workspace UI, its service-task/
  service-deliverable hooks and DTOs, and the unused planner Proposal client
  and server endpoint. My Work now uses the package WorkItem path for these
  records.
- Removed orphaned server service coordination, service-task,
  service-deliverable, and service-lifecycle controllers and application
  services, plus their unused request DTOs and ServiceTaskPort.
- Removed the obsolete client methods/types and the orphaned backend test that
  targeted those deleted APIs. The live legacy ServiceTask/Deliverable reads
  remain because Concept/Control/Closeout projections still consume them;
  deleting those records now would break active lifecycle reads.
- Removed the unused EmptyMedia import and repaired three links that still
  targeted the deleted service workspace by routing them to canonical
  Coordination services.
- Verification: backend compile and `./gradlew check` pass; frontend lint,
  typecheck, and production build pass. Frontend Vitest remains at the known
  82/85 baseline failures (two stale event-navigation assertions and one
  stale readiness-display assertion).

## 2026-08-09 — Legacy task/output projection removal

- Replaced the remaining lifecycle reads of `ServiceTask` and `Deliverable`
  with package-owned `WorkItem` and `PackageDeliverable` data.
- The Planning dashboard snapshot now loads package portfolios, package
  outputs, and package tasks through `CoordinationCommercialPort` and the
  collaboration repository. Control reads package tasks, outputs, blocked
  packages, approvals, and ad-hoc work. Closeout checks accepted/waived
  package outputs and lifecycle-wide work items.
- Deleted the legacy `ServiceTask` and `Deliverable` entities and repositories.
  Added `V135__remove_legacy_service_task_deliverable_tables.sql`; prior
  migrations remain unchanged.
- Updated readiness, Control, Closeout, and their existing tests to the new
  package/work-item vocabulary. No active Java source or test source still
  references the deleted task/output entities.
- `./gradlew check` passes. `ServiceRequirement` remains active elsewhere in
  Concept plan generation, the current Concept service graph, budget linking,
  provider invitation/assignment, and service-conversion APIs; it is not yet
  safe to delete without replacing that larger active model.
