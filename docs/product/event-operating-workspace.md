# Eventorch Event Operating Workspace

> Status: Canonical product goal
>
> Effective: 2026-06-14
>
> Authority: This document is subordinate only to `CLAUDE.md`. It supersedes
> every prior product strategy, roadmap, sitemap, lifecycle proposal, and tool
> strategy that conflicts with it.

## Product Mission

Eventorch is a shared event operating workspace that turns a professional event
brief into accountable planning, decisions, team work, vendor delivery, live
execution, financial closeout, and reusable learning.

The product is not a generic ClickUp clone and must not embed a complete
project-management application. Eventorch owns event-domain logic and uses
focused libraries or bounded services only for supporting capabilities.

The canonical operating loop is:

```text
Brief
→ Plan
→ Decisions
→ Assigned Work
→ Vendor Delivery
→ Live Execution
→ Financial Closeout
→ Learning
```

Every major feature must strengthen this loop. A standalone feature that does
not create, advance, govern, or explain event work is not a priority.

## Product Principles

1. One event is one shared operating workspace.
2. Planning intelligence remains Eventorch's core differentiator.
3. Every actionable item has an owner, status, due date, context, and history.
4. Discussion and decisions stay attached to the work they affect.
5. Planner, team, client, and vendor views project the same domain records with
   different permissions.
6. Phase changes do not duplicate or abandon services, work, decisions, or
   history.
7. Specialist tools operate inside Eventorch context and persist domain output.
8. PostgreSQL remains the source of truth; integrations sit behind adapters.
9. Readiness is derived from real work and decisions, not decorative progress.
10. Eventorch must support the complete lifecycle before expanding its tool
    catalogue.

## Canonical Information Architecture

```text
Event
├── Overview
├── My Work
├── Plan
│   ├── Understanding of the Brief
│   ├── Strategy and Big Idea
│   ├── Open Items and Clarifications
│   ├── Workstreams and Services
│   ├── Risk Register
│   └── Dependencies
├── Delivery
│   ├── Services
│   ├── Schedule
│   ├── Vendors
│   └── Run of Show
├── Budget
├── Files
├── People
└── Activity
```

The event workspace is the complete event-scoped application shell represented
by this information architecture. **Workspace is not a top-level navigation
item.** A page that only lists activatable, unavailable, or future tools is not
an event workspace and must not remain an active destination.

The term **service workspace** is valid and intentionally narrower. It is the
contextual operating surface for one service record and is reached from Plan /
Workstreams and Services, Delivery / Services, or an assigned item in My Work.
It must not be presented as a second event-level workspace.

### Canonical Frontend Navigation

The authenticated planner application uses one event switcher and one
event-scoped primary navigation:

| Navigation item | Canonical route | Purpose |
|---|---|---|
| Overview | `/events/:eventId/overview` | Attention summary, readiness, deadlines, decisions, vendor responses, budget exposure, and recent activity |
| My Work | `/events/:eventId/my-work` | Work assigned to the signed-in planner or team member |
| Plan | `/events/:eventId/plan/:section` | Understanding, strategy, open items, services, risks, and dependencies |
| Delivery | `/events/:eventId/delivery/:section` | Service delivery, schedule, vendors, and run of show |
| Budget | `/events/:eventId/budget` | Allocations, quotes, commitments, invoices, payments, changes, and variance |
| Files | `/events/:eventId/files` | Event and context-linked files |
| People | `/events/:eventId/people` | Planning team, client contacts, vendor contacts, roles, access, and assignments |
| Activity | `/events/:eventId/activity` | Chronological event history |

`/events/:eventId` redirects to Overview. Plan and Delivery may use nested
routes or tabs, but they must preserve the hierarchy and labels above. Mobile
navigation may collapse the same items; it must not introduce a second sitemap.

The canonical Plan sections are:

```text
/plan/understanding
/plan/strategy
/plan/open-items
/plan/services
/plan/risks
/plan/dependencies
```

The canonical Delivery sections are:

```text
/delivery/services
/delivery/schedule
/delivery/vendors
/delivery/run-of-show
```

Service records have one canonical contextual destination:

```text
/events/:eventId/services/:serviceId
```

That destination is the service workspace. Its Overview, Requirements, Tasks,
Conversation, Vendors, Files, Costs, Approvals, and Activity sections are
sub-navigation inside the service context, not additions to the event primary
navigation.

### Navigation and Terminology Rules

1. Use **event workspace** only for the complete event-scoped shell, never for a
   tool catalogue or a single page.
2. Use **service workspace** only for the contextual surface of one service.
3. Specialist tools do not receive top-level navigation. They render inside the
   Plan, Delivery, Budget, or service context that owns their persisted output.
4. Unavailable tools are not primary navigation. A future capability may be
   described in product documentation but must not create a dead-end route.
5. Overview answers "what needs attention next"; My Work answers "what is
   assigned to me"; Plan answers "what are we deciding"; Delivery answers "what
   are we executing".
6. People owns planning-team membership, client contacts, vendor contacts,
   access, roles, and assignments. These must not be split across Planning and
   organization settings.
7. A user must always be able to identify the current event, current section,
   current record, and the next valid action.

### Legacy Route Convergence

Active routes that predate this information architecture must converge through
redirects and incremental view moves:

| Current route or label | Canonical destination |
|---|---|
| `/events/:eventId/planning` or "Event Brief" | `/events/:eventId/plan/understanding` |
| `/events/:eventId/planning/services` or "Workstreams" | `/events/:eventId/plan/services` |
| `/events/:eventId/planning/risks` | `/events/:eventId/plan/risks` |
| `/events/:eventId/planning/graph` | `/events/:eventId/plan/dependencies` |
| `/events/:eventId/planning/team` or "Team & Clients" | `/events/:eventId/people` |
| `/events/:eventId/workspace/budget-builder` | `/events/:eventId/budget` |
| `/events/:eventId/workspace/rfp-builder` | `/events/:eventId/delivery/vendors`, preserving the selected service |
| `/events/:eventId/planning/services/:serviceId/workspace` | `/events/:eventId/services/:serviceId` |
| `/events/:eventId/workspace` | Remove from navigation and redirect to Overview |
| `/events/:eventId/workspace/:capability` | Redirect to the owning Plan, Delivery, Budget, or service context |
| `/events/:eventId/coordination` | `/events/:eventId/delivery/services` until the Phase 5 coordination dashboard is complete |

Compatibility redirects may remain while links, breadcrumbs, tests, and saved
bookmarks migrate. New code must link only to canonical destinations.

The event lifecycle is:

```text
Planning
→ Planning Review
→ Coordination Handover
→ Coordination
→ Event Day
→ Post Event
→ Closed
```

Coordination includes operational dashboards and dependency views. A dependency
graph alone is not a coordination workspace.

## Existing Planning Views

Current planning capabilities are preserved and repositioned:

| Existing capability | Canonical location | Required connection |
|---|---|---|
| Understanding of the Brief | Plan / Understanding | Sources, clarifications, decisions, approvals, versions |
| Big Idea | Plan / Strategy | Objectives, comments, reviewers, client approval, versions |
| Clarification questions | Plan / Open Items | My Work, assignee, due date, conversation, resulting change |
| Workstreams and service table | Plan / Workstreams and Services | Ownership, readiness, service workspace |
| Service detail | Service workspace / Overview and Requirements | Tasks, conversation, files, vendors, costs, approvals |
| Risk register | Plan / Risks | Owner, mitigation work, escalation, linked services |
| Dependency graph | Plan / Dependencies and Coordination | Real work dependencies and impact |
| Team and clients | People | Roles, permissions, assignments, participation |
| Budget builder | Budget | Allocations, quotes, commitments, invoices, payments |
| RFP builder | Delivery / Vendors and service workspace | RFP, vendor quote, comparison, recommendation, award |
| Review links | Client or vendor portal | Persistent portal records with token access as fallback |

These views are the planning intelligence layer. They must not be discarded or
replaced by a generic task board.

## Shared Collaboration Model

The backend must converge on these first-class concepts:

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

`WorkItem` is event-scoped and may be linked to an event, workstream, service,
risk, approval, vendor assignment, or run-of-show item.

Every important domain mutation emits an activity entry. Notifications are
delivery projections of business events, not the business event itself.

## Service Workspace

Every service uses one consistent workspace:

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

The same service record continues through planning, coordination, execution,
and closeout. Specialist tools render inside this shell and persist through
application services. A callback or console log is not a valid tool handoff.

## Role Experiences

### Planner

- Needs attention
- Upcoming deadlines
- Blocked services
- Pending client decisions
- Pending vendor responses
- Budget exposure
- Recent event activity

Planner entry and flow:

```text
Events
→ Event Overview
→ Plan / Understanding
→ Plan / Strategy and Open Items
→ Plan / Workstreams and Services
→ assign planning-team work
→ request client decisions
→ source vendors from a service
→ compare and award vendor quotes
→ manage Delivery and Budget
→ execute, reconcile, and close the event
```

### Team Member

- Assigned work
- Mentions
- Due and overdue work
- Blocked work
- Decisions and approvals requiring action

Planning-team members use the same authenticated event application as the
planner. Their default event entry is My Work, and their access to Plan,
Delivery, Budget, People, and individual service workspaces is permission and
assignment scoped. They do not receive a separate generic team workspace.

### Client

- Event progress
- Questions and decisions requiring response
- Approvals and requested changes
- Budget changes
- Shared documents
- Contextual planner conversation

Clients use the client portal, projected from the same event, decision,
approval, conversation, file, and budget-change records. Their primary
navigation is:

```text
Overview
→ Decisions and Approvals
→ Shared Files
→ Conversation
```

Review links may deep-link into a specific decision, but successful access must
retain a route back to the persistent client portal. Clients do not enter the
planner's Plan, Delivery, or service administration views.

### Vendor

- Assigned services
- RFP invitations and quote submission
- Requirements and deliverables
- Documents and invoices
- Planner conversation
- On-site status

Vendors use the vendor portal, projected from the same service, invitation,
proposal, deliverable, file, invoice, and conversation records. Their primary
navigation is:

```text
Assigned Services
→ Request or RFP
→ Quote
→ Requirements and Deliverables
→ Files and Invoices
→ Conversation and Delivery Status
```

Vendors never see the event's internal plan, other vendors' quotes, client
decisions, or the full event budget.

### Actor Handoffs

Actor experiences are not separate workflows. They are permissioned views of
one workflow:

```text
Planner defines and assigns work
→ planning-team member executes or escalates it
→ client responds to a requested decision or approval
→ planner applies the decision to Plan, Delivery, or Budget
→ vendor responds to a service request and delivers the awarded scope
→ planner and team verify delivery and reconcile cost
→ all mutations appear in the same event Activity history
```

No handoff may require copying a service, proposal, decision, task, file, or
financial record into another "workspace".

## Procurement Flow

The canonical procurement lifecycle is:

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

The vendor submits the quote. The planner must not create a vendor proposal and
then ask that vendor to accept it.

## Native Versus Open Source

Build internally:

- Event planning and readiness
- Clarification and decision resolution
- Work ownership and handoffs
- Service orchestration
- Vendor readiness and procurement state
- Event budget hierarchy and commitments
- Event permissions and audit history
- Event-day execution and closeout

Use focused open-source modules where appropriate:

- TanStack Table for operational tables
- dnd-kit for board interactions
- React Flow for structured dependency views
- Tiptap for structured documents and contextual editing
- PDF.js for PDF preview
- MinIO or S3-compatible storage for file bytes

Defer advanced infrastructure and specialist tools until the core operating
loop works end to end.

## Delivery Sequence

### Phase 1: Collaboration Core

Backend:

- WorkItem
- Comment and Conversation
- ActivityEntry
- Notification

Frontend:

- Event Overview
- My Work
- Activity
- Reusable contextual discussion panel

First vertical workflow:

```text
Clarification question
→ assigned to a team member or client
→ appears in My Work
→ discussed and answered
→ updates the Understanding
→ activity recorded
→ planner notified
```

### Phase 2: Service Coordination

- Unified service workspace
- Requirements and deliverables
- Service tasks
- Files
- Service status transitions
- Contextual service conversation

### Phase 3: External Collaboration

- Persistent client portal
- Persistent vendor portal
- Scoped portal APIs
- RFP and vendor quote lifecycle
- Quote comparison and vendor award

### Phase 4: Financial Control

- Budget allocations
- Estimates and quotes
- Approvals and commitments
- Invoices and payments
- Budget changes and variance

### Immediate Navigation Convergence Gate

This gate is required after Phase 4 and before further Phase 5 frontend
expansion. It corrects navigation debt that should have been resolved when the
Event Overview and service coordination surfaces were introduced.

1. Replace the current primary navigation with the canonical event navigation.
2. Introduce a real Event Overview as the default event route.
3. Remove the event-level tool catalogue from navigation and add compatibility
   redirects from its routes.
4. Move Budget, RFP/vendor sourcing, People, risks, dependencies, and services
   to their canonical locations without duplicating domain records.
5. Preserve the service workspace as the single contextual service surface and
   give it canonical breadcrumbs back to Plan and Delivery.
6. Make planning-team members land on My Work and enforce assignment-scoped
   navigation.
7. Ensure client and vendor deep links return to their persistent portals.
8. Add navigation tests for planner, team member, client, and vendor permission
   boundaries.
9. Verify desktop and mobile navigation with the required browser tooling.

This is a route and information-architecture refactor, not a broad feature
rewrite. Existing working views should be moved or linked into the canonical
shell before obsolete routes are quarantined.

### Phase 5: Full Lifecycle

- Coordination dashboard
- Event-day run of show
- Live status and incident handling
- Post-event reconciliation
- Lessons learned and reusable templates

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

- The relevant actor can discover it from the event workspace.
- The action persists through the backend domain and application layers.
- Ownership, permissions, status, and audit history are enforced.
- Related participants can respond from their appropriate surface.
- The result updates downstream readiness, work, budget, or delivery state.
- Tests cover the principal workflow and permission boundary.
- No active conflicting implementation remains outside `depricated/`.

The first marketable release must allow a planner to create an event from a
brief, collaborate with a team, obtain client decisions, source vendors, track
delivery, and retain one coherent event history.
