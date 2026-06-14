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

### Team Member

- Assigned work
- Mentions
- Due and overdue work
- Blocked work
- Decisions and approvals requiring action

### Client

- Event progress
- Questions and decisions requiring response
- Approvals and requested changes
- Budget changes
- Shared documents
- Contextual planner conversation

### Vendor

- Assigned services
- RFP invitations and quote submission
- Requirements and deliverables
- Documents and invoices
- Planner conversation
- On-site status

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
