# Eventorch Event Lifecycle Workspace — The 5C Model

> Status: Canonical product goal
>
> Effective: 2026-07-09
>
> Authority: This document is subordinate only to `CLAUDE.md`. It supersedes
> every prior product strategy, roadmap, sitemap, lifecycle proposal, and
> navigation model that conflicts with it — including the former event
> operating workspace strategy (ADR-013, 2026-06-14) and the lifecycle and
> navigation portions of ADR-012. See ADR-014 in `.ai/memory/decisions.md`.

## Product Mission

Eventorch is a shared event lifecycle workspace that carries a professional
corporate event through five stages — from the client brief to financial,
operational, and strategic closure — over one connected set of domain records.

The canonical lifecycle is the 5 Cs:

```text
1. Concept       the event is defined, understood, and approved
2. Coordination  the approved concept becomes a deliverable plan
3. Control       the baselined plan is governed by exception
4. Culmination   the event is executed live
5. Closeout      the event is settled and its learning is captured
```

Every major feature must advance an event through this lifecycle. A standalone
feature that does not create, advance, govern, execute, or close event work is
not a priority.

The product is not a generic project-management clone. Eventorch owns
event-domain logic and uses focused libraries or bounded services only for
supporting capabilities.

## The Organizing Principle

**The 5 Cs describe where the event is in its lifecycle. Business capabilities
describe what users can do at that stage.**

Workstreams, services, tasks, vendors, budgets, risks, approvals, documents,
and people are reusable business capabilities beneath the lifecycle. Every
domain record exists exactly once, has exactly one **home stage**, and appears
in other stages only as a stage-specific **projection** of the same record —
one domain model with lifecycle-specific views, never five disconnected
implementations.

## Product Principles

1. One event is one shared lifecycle workspace.
2. Planning intelligence — brief understanding, Big Idea, clarification
   questions, workstreams, services, risks, dependencies, readiness, and
   approvals — remains Eventorch's core differentiator. The lifecycle connects
   it to accountable delivery; it never replaces it.
3. Every actionable item has an owner, status, due date, context, and history.
4. Discussion and decisions stay attached to the work they affect.
5. Planner, team member, client, and vendor views project the same domain
   records with different permissions.
6. Stage changes never duplicate or abandon services, work, decisions, or
   history.
7. One domain record has one home stage; other stages render projections,
   never copies.
8. Navigation shows only views that exist, with at most six sub-items per
   stage. Related facets merge into composite views instead of new nav items.
9. Readiness is derived from real work and decisions, not decorative progress.
10. PostgreSQL remains the source of truth; integrations sit behind adapters.
11. Cross-cutting capabilities — work items, notifications, comments,
    activity, permissions — are built once and consumed by every stage, never
    re-implemented per stage.

## Lifecycle State Model

```text
EventStage:   CONCEPT → COORDINATION → CONTROL → CULMINATION → CLOSEOUT
StageStatus:  NOT_STARTED · IN_PROGRESS · READY_FOR_GATE · COMPLETE
```

- Each stage carries its own `StageStatus`. `event.currentStage` is derived —
  the first incomplete stage — never stored independently.
- Each stage closes through an explicit **gate**:

| Stage | Exit gate | Gate owner |
|---|---|---|
| Concept | Concept Approval | Client |
| Coordination | Coordination Readiness | Planner (readiness engine) |
| Control | Execution readiness review | Planner |
| Culmination | Event completion | Planner |
| Closeout | Event Closure | Planner + client acceptance |

- **Stages are places, not locks.** All five stages are always navigable — a
  planner drafts the run of show during Coordination and logs closeout notes
  during Culmination. The state machine drives the stepper, gates, readiness,
  and Overview; it never restricts navigation.
- Control's views (exceptions, risks, approvals) remain fully active during
  Culmination; its gate marks the pre-event readiness review, not the end of
  governance.
- Stage readiness is computed by one canonical stage-readiness engine that
  generalizes the existing plan readiness evaluator. Parallel ad-hoc readiness
  formulas are forbidden.
- The legacy per-phase columns from `V64__event_phase_states.sql` remain in
  the database (applied migrations are immutable) but are superseded. A new
  migration introduces the stage-state columns and maps existing phase states
  onto them.

## Canonical Information Architecture

```text
EVENTORCH
[ Event name · date · ①─②─③─④─⑤ stage stepper ]

Overview                          command centre
My Work                           assigned items, pinned above the lifecycle

EVENT LIFECYCLE
1. Concept
   ├── Brief                      brief intake + Brief Understanding document
   │                              (objectives, audience, scope, constraints,
   │                              success metrics as sections, not nav items)
   ├── Big Idea                   strategic concept, narrative, pillars
   ├── Open Questions             clarifications + resolution engine
   ├── Commercial                 client spending authority for Coordination
   └── Concept Approval           the stage gate
2. Coordination
   ├── Master Plan                workstreams, responsibilities, timeline, dependencies
   ├── Services                   external-service register + service workspace
   ├── Vendors                    sourcing, RFPs, quotes, selection
   └── Readiness                  the Coordination gate
3. Control
   ├── Control Centre             exceptions only: overdue, blocked, variance
   ├── Risks                      risk register
   └── Approvals                  approval workflow
       later: Budget Control · Change Requests · Issues · Decisions
4. Culmination
   └── Run of Show                chronological execution sequence
       later: Live Command Centre · Event-Day Schedule · Incidents ·
              Live Tasks · Vendor Check-in
5. Closeout
   └── Completion Checklist
       later: Financial Reconciliation · Feedback · Performance · Lessons

SHARED
Budget · Documents · People · Activity

Event Settings
```

### Canonical Frontend Navigation

| Navigation item | Canonical route | Purpose |
|---|---|---|
| Overview | `/events/:eventId/overview` | Current stage, attention items, gate readiness, budget exposure, recent activity |
| My Work | `/events/:eventId/my-work` | Work assigned to the signed-in user, across all stages |
| Concept | `/events/:eventId/concept/:section` | `brief`, `big-idea`, `open-questions`, `commercial`, `approval` |
| Coordination | `/events/:eventId/coordination/:section` | `master-plan`, `services`, `vendors`, `readiness` |
| Control | `/events/:eventId/control/:section` | `centre`, `risks`, `approvals` |
| Culmination | `/events/:eventId/culmination/:section` | `run-of-show` |
| Closeout | `/events/:eventId/closeout/:section` | `checklist` |
| Budget | `/events/:eventId/budget` | One financial record projected across all five stages |
| Documents | `/events/:eventId/documents` | Event and context-linked files |
| People | `/events/:eventId/people` | Planning team, client contacts, vendor contacts, roles, access |
| Activity | `/events/:eventId/activity` | Chronological event history |

`/events/:eventId` redirects to Overview. Each stage route without a section
redirects to its first section. Mobile navigation collapses the same items and
must not introduce a second sitemap.

Service records keep one canonical contextual destination:

```text
/events/:eventId/services/:serviceId
```

That destination is the **service workspace** — the only service detail
surface. Its Overview, Requirements, Tasks, Conversation, Vendors, Files,
Costs, Approvals, and Activity sections are sub-navigation inside the service
context, not additions to the event navigation.

## Home Stages and Projections

| Domain | Home stage | Projections elsewhere |
|---|---|---|
| Brief, Brief Understanding, Big Idea, Open Questions | Concept | Referenced read-only from any stage |
| Workstreams, Services, Tasks, Dependencies | Coordination | Delivery status in Culmination |
| Vendors | Coordination | Contract/SLA exceptions in Control · check-in in Culmination · sign-off and payment in Closeout |
| Budget | Shared financial spine | Concept estimate · Coordination plan · Control variance · Culmination spend · Closeout reconciliation |
| Risks, Approvals, Change Requests | Control | Risk and approval chips inside Concept and Coordination views |
| Run of Show, Incidents, Live Tasks | Culmination | Drafted during Coordination; executed live |
| Reconciliation, Feedback, Lessons | Closeout | — |
| Documents, People, Activity | Shared | Filtered views inside every stage |

## Navigation and Terminology Rules

1. Navigation shows only views that exist. A future capability may be
   documented here but must never create a dead-end route or placeholder page.
2. At most six sub-items per stage. Related facets merge into one composite
   view — the Brief Understanding document owns objectives, audience, scope,
   constraints, and success metrics as internal sections.
3. Every domain has one home stage. Other stages surface projections inside
   existing views, never as new navigation items.
   Budget is the deliberate shared-domain exception: money is one continuous
   event record whose meaning changes by lifecycle stage, so it has one shared
   route and stage-specific projections rather than a Coordination-owned copy.
4. One service surface: the service workspace. Stage service lists are views
   over the same records with stage-appropriate columns.
5. Specialist tools never receive navigation of their own. They render inside
   the stage or service context that owns their persisted output. A page that
   lists activatable, unavailable, or future tools is not a workspace and must
   not exist as a destination.
6. Labels use event-planner language. Canonical renames:

| Former label | Canonical label |
|---|---|
| Understanding / UoB | Brief Understanding |
| Strategy | Big Idea |
| Open Items and Clarifications | Open Questions |
| Coordination Handover | Coordination Readiness |
| Files | Documents |
| Orchestration (any UI heading) | dropped entirely |
| Phase (Planning / Promotion / Event Day / Post Event) | Stage (the 5 Cs) |

7. A user must always be able to identify the current event, current stage,
   current record, and the next valid action. The stage stepper is always
   visible in the event header.
8. Marketing, communications, and registration build-up are Coordination
   workstreams; registration and guest operations on the day live in
   Culmination. Promotion is not a lifecycle stage.

## Legacy Route Convergence

| Former route | Canonical destination |
|---|---|
| `/plan/understanding` | `/concept/brief` |
| `/plan/strategy` | `/concept/big-idea` |
| `/plan/open-items` | `/concept/open-questions` |
| `/plan/services` | `/coordination/services` |
| `/plan/risks` | `/control/risks` |
| `/plan/dependencies` (+ fullscreen) | `/coordination/master-plan` (dependency view) |
| `/delivery/services` | `/coordination/services` |
| `/delivery/schedule` | `/coordination/master-plan` (timeline view) |
| `/delivery/vendors` | `/coordination/vendors` |
| `/delivery/run-of-show` | `/culmination/run-of-show` |
| `/budget` | `/coordination/budget` |
| `/files` | `/documents` |
| `/coordination` (old redirect stub) | `/coordination/master-plan` |
| `/planning/*`, `/workspace/*` (legacy) | Owning stage destination, then quarantine |

Compatibility redirects may remain while links, breadcrumbs, tests, and saved
bookmarks migrate. New code must link only to canonical destinations. The two
persistent shell rails (orchestration rail, plan open-items rail) are
dissolved: workstream cards become the Master Plan workstreams view, external
services become the Services register, readiness becomes the Readiness section
and an Overview card, and open items live in Concept / Open Questions.

## Shared Collaboration Model

The backend converges on these first-class concepts:

```text
WorkItem
Conversation
Comment
Mention
Watcher
ActivityEntry
Decision
ApprovalRequest
Notification
FileAsset
EntityAttachment
Handoff
```

`WorkItem` is event-scoped and spans stages: a planning task, a run-of-show
duty, and a closeout action are the same kind of record with owners, due
dates, and status. This single model is what makes My Work, notifications, and
Overview work everywhere without per-stage re-implementation.

Every important domain mutation emits an activity entry. Notifications are
delivery projections of business events, not the business event itself.

## Concurrent Collaboration

A planning team works on one event simultaneously without conflict through
four mechanisms, in priority order:

1. **Ownership partitions the event.** Every service and work item has one
   owner; workstreams split the event into lanes. My Work scopes each member
   to their assignments.
2. **Decisions serialize through gates and approvals**, never silent edits.
3. **Optimistic locking on collaborative aggregates** (services, workstreams,
   risks, budget lines, run-of-show items) with a friendly conflict response
   in the UI instead of silent last-write-wins. Edit surfaces stay small and
   field-scoped to shrink the collision window.
4. **Notifications and activity provide awareness.** Real-time push arrives
   with the Culmination live tooling, which requires it, and the rest of the
   app inherits it.

## Service Workspace

A service is an event capability delivered by an external venue, vendor,
agency, specialist, or managed-service provider. Internal planner
responsibilities, approvals, finance duties, and team tasks are work items or
records in their owning capability; using an integrated software tool does not
turn that internal work into a service.

A workstream is the neutral accountable delivery lane above those records. It
may contain internal responsibilities, external services, milestones, and
dependencies. Master Plan shows that complete event-level structure; My Work
shows only assigned work items, and Services shows only the external-service
projection. Services presents those services as a flat register with a
read-only workstream reference; workstream generation and editing remain in
Master Plan.

Every external service uses one consistent workspace:

```text
Service Workspace
├── Overview
├── Requirements
├── Tasks
├── Conversation
├── Vendors
├── Files
├── Costs
├── Approvals
└── Activity
```

The same service record continues through all five stages. Specialist tools
render inside this shell and persist through application services. A callback
or console log is not a valid tool handoff.

## Role Experiences

### Planner

Full lifecycle access. Entry flow:

```text
Events → Overview
→ Concept: brief, Big Idea, open questions, client approval
→ Coordination: master plan, services, vendors, budget, readiness
→ Control: exceptions, risks, approvals
→ Culmination: run of show and live execution
→ Closeout: checklist, reconciliation, learning
```

### Team Member

Same authenticated application; default entry is My Work. Access to stages and
individual service workspaces is permission- and assignment-scoped. No
separate generic team workspace.

### Client

Client portal, projected from the same records. The client sees event
progress, Concept approval, decisions and approvals from Control, budget
changes, shared documents, and Closeout acceptance. Clients never enter the
planner's stage administration views.

### Vendor

Vendor portal, projected from the same service, invitation, proposal,
deliverable, file, invoice, and conversation records. Vendors never see the
internal plan, other vendors' quotes, client decisions, or the full budget.

### Actor Handoffs

Actor experiences are permissioned views of one workflow. No handoff may
require copying a service, proposal, decision, task, file, or financial
record into another surface.

## Procurement Flow

```text
Planner publishes RFP
→ Vendors submit quotes
→ Planner compares quotes
→ Planner recommends a vendor
→ Client or budget owner approves
→ Planner awards the service
→ Commitment enters the budget
→ Vendor delivers
→ Invoice is reconciled and paid
```

The vendor submits the quote. The planner must not create a vendor proposal
and then ask that vendor to accept it.

## Native Versus Open Source

Build internally: event lifecycle and readiness, clarification and decision
resolution, work ownership and handoffs, service orchestration, vendor
procurement state, event budget hierarchy and commitments, permissions and
audit history, event-day execution, and closeout.

Use focused open-source modules where appropriate: TanStack Table, dnd-kit,
React Flow, Tiptap, PDF.js, MinIO/S3-compatible storage.

Defer advanced infrastructure and specialist tools until the lifecycle works
end to end.

## Delivery Sequence

### Wave 0 — Source of truth (this document)

ADR-014, this document, `CLAUDE.md` / `AGENTS.md` pointer updates, quarantine
of the superseded strategy.

### Wave 1 — Lifecycle backend

`EventStage` and `StageStatus` enums, a new migration adding stage-state
columns with a data migration from the V64 phase states, stage-gate
endpoints, and the generalized stage-readiness engine.

### Wave 2 — New app shell

Sidebar with lifecycle groups, header stage stepper, 5C route skeleton
reading the real stage model, compatibility redirects from all former routes,
removal of the two persistent rails from the shell.

### Wave 3 — Concept and Coordination

Relocate views into their home stages, merge brief facets into the Brief
Understanding document, build the single service surface, absorb rail content
into the Coordination pages, quarantine the old shell and navigation.

### Wave 3.5 — Collaboration foundation

Unified `WorkItem` across stages, the notification engine, optimistic locking
and conflict UX on collaborative aggregates.

### Wave 4 — Control v1 and Overview command centre

Exceptions engine feeding both the Control Centre and the Overview attention
block; generalized approvals; risks relocated.

### Wave 5 — Culmination and Closeout v1

Run of Show enhancements toward a live command centre (incidents, live tasks,
real-time push), Completion Checklist, and first reconciliation views.

## Refactor Governance

1. Refactor through vertical workflows, not broad rewrites.
2. Reuse active foundations when they support this goal.
3. Move conflicting, redundant, unreachable, incomplete, or unrelated active
   material to `depricated/`; do not delete it.
4. Preserve repository-relative paths in quarantine when practical.
5. Never import, build, test, or derive new implementation from quarantined
   material.
6. Never move or edit applied Flyway migrations.
7. Update active tests and documentation with each migrated workflow.
8. Do not add open-source infrastructure before a proven workflow requires it.

## Definition of Product Progress

A feature is complete only when:

- The relevant actor can discover it from its home stage or shared section.
- The action persists through the backend domain and application layers.
- Ownership, permissions, status, and audit history are enforced.
- Related participants can respond from their appropriate surface.
- The result updates downstream readiness, work, budget, or delivery state.
- Tests cover the principal workflow and permission boundary.
- No active conflicting implementation remains outside `depricated/`.

The first marketable release must allow a planner to take an event from a
client brief through Concept approval, coordinate services and vendors,
govern the plan by exception, run the show from the Run of Show, and close
the event with one coherent history.
