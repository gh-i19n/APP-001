# Coordination operating model

## Product promise

Coordination is the collaboration and management centre where a planning team
turns an approved event concept into accepted delivery outcomes. It is not a
project backlog. It tells every participant what outcome they support, what
they are responsible for, what is stopping delivery, who must act next, and
what evidence proves the outcome was delivered.

The Delivery Package is the boundary for this work. Services, tasks,
deliverables, decisions, dependencies, discussions, and activity must never
float independently of their package context.

## Coordination hierarchy

```text
Event planning team
└── Delivery Package
    ├── One accountable Package Lead
    ├── Package delivery team
    │   ├── Responsible coordinators
    │   ├── Contributors
    │   └── Assigned reviewers
    ├── Internal tasks
    ├── External service engagements
    ├── Expected deliverables
    ├── Decisions and dependencies
    └── Package activity and discussion
```

The event team is the pool of people available to the event. The package team
is the smaller group authorised and responsible for one outcome. Membership of
the event team alone never makes a person eligible for package work.

## People and authority

Functional titles such as Venue Manager, Technical Producer, or Guest
Experience Lead are organisation language and may be edited. Authority is a
stable product concept and is not inferred from those titles.

| Authority | Responsibility | Scope |
| --- | --- | --- |
| Lead Planner | Answers for the event and package portfolio | Every package |
| Delivery Lead | Coordinates delivery across the event | Every package's delivery work |
| Accountable | Answers for one package outcome | Their package |
| Responsible | Coordinates an agreed area of a package | Their package and assigned area |
| Contributor | Performs named responsibilities | Their assigned tasks |
| Reviewer | Reviews a named output or decision | Their assigned reviews |
| Observer | Follows progress without changing it | Read-only package access |
| Provider | Supplies an external service | Provider portal and contracted service only |

An active package has exactly one Accountable member. Accountable,
Responsible, and Contributor members may receive tasks. A service coordinator,
deliverable owner, reviewer, and decision authority must be an active member of
the same package. Providers are external relationships and are never internal
package owners.

Removing a package member requires their open responsibilities to be
reassigned, completed, or explicitly cancelled first. Ending event membership
must apply the same rule across every active package.

## Connected child journeys

Every meaningful child has an owner, current state, next action, history, and
completion condition. Child journeys remain subordinate to the package outcome.

### Delivery Package

```text
Draft → Planned → Ready → Active → Delivered → Accepted → Closed
```

Cancelled is a terminal operational state. An archived package and all of its
children disappear from active work, search, notifications, dashboards, and My
Work while retaining deliberate audit history.

### Task

```text
Unassigned → Assigned → In progress → Blocked → Completed
                                      ↘ Cancelled
```

A task is an internal responsibility. It belongs to exactly one package and
may optionally support one service, deliverable, decision, or dependency.
Completion is evidence of work; it does not itself accept a deliverable.

### Service engagement

```text
Need identified → Brief ready → Sourcing → Quotes received → Recommended
→ Award pending → Awarded → Contracted → In delivery → Delivered
→ Accepted → Closed
```

A service engagement is the complete external-provider relationship. It has an
internal package coordinator and may produce one or more package deliverables.
Cancellation records a reason and closes its unfinished responsibilities.

### Deliverable

```text
Defined → In progress → Submitted → Review
                               ├── Changes required → Resubmitted
                               ├── Accepted
                               └── Waived with reason
```

A deliverable is inspectable proof of an expected output. It has acceptance
criteria, an owner, an acceptance authority, evidence, review history, and a
final acceptance method. Package acceptance depends on accepted or deliberately
waived deliverables rather than task counts.

### Decision

```text
Decision needed → Options recorded → Decided → Communicated
```

A decision records the question, requester, authority, due date, options,
rationale, outcome, and affected package records. A decision is not a task.

### Dependency

```text
Proposed → Confirmed → Waiting or blocking → Satisfied or waived
```

A dependency identifies both package outcomes, each accountable owner, the
condition that must become true, its delivery impact, and resolution evidence.

## Workspace ownership

The package workspace is the permanent source of truth. It contains Outcome,
Attention, Team and responsibilities, Services, Deliverables, Decisions and
dependencies, and Activity and discussion.

My Work is a personal queue derived from package responsibilities. It never
owns package records. Services is a portfolio projection; mutations return to
the service workspace inside its package context. Dashboards summarize package
truth and never maintain parallel status.

Use a permanent page for work revisited by several people with substantial
history. Use a guided modal for consequential transitions such as issuing an
RFP, awarding a provider, changing accountability, accepting an output, or
cancelling work. Use a small dialog for reversible edits such as changing a due
date or recording a blocker.

## Venue and Site Readiness proof package

The first complete implementation uses one package with this outcome:

> A contracted, compliant, accessible, operationally ready venue that can
> safely receive guests, suppliers, production teams, and event staff.

Its representative team is a Venue and Site Lead (Accountable), Venue
Coordinator and Safety Coordinator (Responsible), Logistics and Guest
Experience coordinators (Contributors), Production Lead and Lead Planner
(assigned reviewers), and a client stakeholder (Observer).

Representative services are venue hire, security, temporary infrastructure,
cleaning and waste, and utilities support. Representative deliverables are the
executed venue agreement, approved floor plan, access and loading plan, safety
pack, emergency plan, and final site-readiness report.

The proof journey must include sourcing, quotation comparison, award,
contracting, task assignment, blocking and recovery, deliverable submission,
changes requested, resubmission, acceptance, dependency resolution, package
acceptance, closure, and archive.

## Failure and recovery contract

- Missing prerequisites offer the action that creates them and return the
  planner to the interrupted journey.
- Invalid transitions are rejected by the server with the current state and a
  valid next action in planner language.
- Failed requests retain entered data and can be retried safely without
  duplicate invitations, awards, submissions, or decisions.
- Concurrent edits use version checks. A conflict refreshes the record and
  explains what changed before the planner retries.
- Authority changes are effective immediately. A stale screen may not bypass
  the server and must refresh its available actions after denial.
- Notification failure never reverses a successful business action; it is
  recorded and retried separately.
- Blocking requires a reason, an expected resolver, and a recovery action.
- Historical and terminal records cannot be silently rewritten.
- Archive removes the entire package tree from operational projections.

## Production acceptance

The model is proven only when separate Lead Planner, Delivery Lead, Accountable,
Responsible, Contributor, Reviewer, and Observer sessions complete the Venue
and Site Readiness journey, including refreshes, retries, permission loss,
concurrent edits, rejection, reassignment, cancellation, and archive.

The implementation is package-generic: no venue-specific lifecycle, role,
permission, or data relationship may exist in application code.
