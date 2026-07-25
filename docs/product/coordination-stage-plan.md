# Coordination Stage Plan

> Status: Proposed implementation contract
>
> Scope: The second C in the canonical lifecycle — Concept → Coordination →
> Control → Culmination → Closeout.

## 1. Purpose

Coordination turns the approved Concept into a deliverable plan that a planning
team can own, cost, source, schedule, and verify.

The output is not a new interpretation of the event. It is a traceable
operating plan derived from the approved Concept baseline:

```text
Approved Concept baseline
  → Coordination proposal
  → Planner-reviewed workstreams, responsibilities, and services
  → Owned, timed, costed, dependency-aware plan
  → Coordination Readiness gate
  → Control projection
```

The approved Concept remains the source of truth for intent. Coordination owns
the delivery model for that intent.

## 2. Inputs and authority

The Coordination generator consumes a versioned Concept baseline containing:

| Input | Role in Coordination | Edit rule during Coordination |
|---|---|---|
| Brief Understanding / UOB | Event fundamentals, audience, scope, exclusions, deliverables, constraints, success criteria | Read-only projection |
| Approved Big Idea | Narrative, strategic proposition, experience principles, objectives | Read-only projection |
| Accepted budget estimate | Financial ceiling and estimate assumptions | Projected into the shared Budget; may be developed, never duplicated |
| Resolved Concept questions | Decisions and assumptions that affect delivery | Read-only history; new delivery questions become Coordination decisions |
| Event dates, venue, audience, format | Planning calculations and timing | Read-only unless Concept amendment is opened |
| People and roles | Available owners and decision-makers | Membership/access may change; assignment history is retained |

The UOB scope section is important, but it is not sufficient by itself. The
generator must also use audience, programme, venue, dates, accessibility,
compliance, communications, registration, catering, accommodation, transport,
AV/production, branding, sustainability, and the accepted budget estimate.

No workstream or service may be created without a source classification:

```text
EXPLICIT       directly required by approved scope or deliverables
CONDITIONAL    activated by a confirmed event criterion
INFERRED       recommended by the event catalog; requires planner acceptance
PLANNER_ADDED  created manually; requires a reason and owner
```

## 3. What Coordination owns

Coordination is complete when the event has a credible delivery plan, not when
every future event-day action is finished.

It owns:

- workstreams and their accountable leads;
- internal responsibilities beneath each workstream, whether assigned or not;
- external-provider services and service briefs;
- requirements, deliverables, acceptance criteria, and service owners;
- dependencies, milestones, critical path, and timing;
- vendor sourcing and provider decisions;
- service-level budget allocations and commitments in the shared Budget;
- coordination tasks, decisions, conversations, files, and activity;
- the draft Run of Show and operational handover inputs;
- the Coordination Readiness gate.

It does not own a second copy of the Concept, a separate budget, event-day
check-in execution, live incidents, or final financial reconciliation.

## 4. Planner journey: start to finish

### Step 0 — Enter Coordination

The planner opens the event Overview and sees:

- the event is at Coordination;
- the approved Concept baseline and its approval/version;
- the next action: review or generate the Coordination proposal;
- current readiness, budget exposure, open decisions, and assigned work.

If the Concept is not locked, Coordination generation is unavailable and the
planner is sent to the Concept gate with the exact blocker.

### Step 1 — Review the Coordination handover

The planner opens Coordination → Master Plan and first sees a handover summary,
not an empty workstream table:

- approved objectives and success measures;
- in-scope deliverables;
- explicit exclusions;
- audience and attendance model;
- programme and venue facts;
- constraints, assumptions, and unresolved delivery implications;
- accepted estimate and budget assumptions;
- decisions inherited from Concept;
- source freshness and baseline version.

The planner can acknowledge the handover and start generation. A missing or
contradictory input creates a Coordination question or sends the planner back
to Concept; it must not silently become an invented service.

### Step 2 — Generate a traceable proposal

Generation requires the approved Concept estimate to have been imported into
the shared budget first. The chain is:

```text
UOB scope -> generated estimate (approved in Concept)
          -> imported shared budget lines (Budget page)
          -> generated workstreams and services
```

A service is proposed only when a real budget line funds it, matched by
capability or by label. Workstreams that carry only internal responsibilities
(Commercial & Supplier Management, Stakeholder Governance) are exempt, because
they are the team's own accountability rather than a purchased capability. If
no budget has been imported yet, generation is refused with an explicit
message instead of producing a Master Plan of internal lanes only. The event
catalog remains a library the planner can add from by hand, and that manual
path does not require a budget line. See ADR-017.

Eventorch generates a proposal from deterministic rules and that
budget-scoped catalog. Generation is idempotent for the same Concept
baseline: refreshing or opening the page must not duplicate workstreams,
services, tasks, or budget lines.

The proposal contains:

- recommended workstreams;
- recommended internal responsibilities under each workstream;
- recommended services under each workstream;
- source classification and source references;
- conditional activation reasons;
- proposed owners and owner roles;
- proposed timing and finish-by dates;
- dependencies and critical-path candidates;
- initial requirements, deliverables, acceptance criteria, and risks;
- the funding budget line, recorded as a real reference on each service;
- validation warnings and assumptions.

Generation must be deterministic for the same baseline and catalog version.
AI may help interpret upstream brief material, but it must not silently author
the final Coordination structure.

### Step 3 — Review the workstream model

The planner reviews the proposal at lane level before editing individual
responsibilities or services. A workstream is an accountable delivery lane,
not a sentence from the brief, a budget category, or an external-service
category.

Each workstream has separate child models:

```text
Workstream
  ├── Internal responsibilities → event-team accountability; may be unassigned
  ├── External services         → provider/vendor coordination
  └── Milestones/dependencies   → timing and handoffs
```

Master Plan shows the complete event-level model. My Work shows only
responsibilities or tasks assigned to the signed-in user. Services shows only
external-provider requirements; internal work never acquires provider,
contract, or supplier-readiness fields.

The editing workflow follows that ownership:

- Master Plan creates, imports, renames, merges, or removes workstreams.
- Master Plan owns the approved-Concept handoff that generates or refreshes the
  shared Coordination structure.
- Adding a corporate catalog workstream also adds its internal responsibility
  template, but does not silently activate external services.
- Master Plan creates, edits, assigns, progresses, or removes internal
  responsibilities beneath a workstream.
- Services adds an external service by first selecting an existing Master Plan
  workstream, then choosing a catalog capability or creating a custom service.
- Services is a flat external-service register. It shows the owning workstream
  as read-only context and never renders editable or expandable workstream
  rows.
- Services has one `Add external service` action. It does not repeat that
  action on each workstream label.
- Service writes must resolve the exact active Master Plan workstream in the
  same plan; neither the frontend nor API may invent a workstream identifier.
- An internal-only lane remains visible in Master Plan but produces no row in
  Services.
- My Work receives a responsibility only after it is assigned to the signed-in
  planner. Unassigned event accountability remains visible in Master Plan.

For a typical corporate event, the catalog may propose lanes such as:

| Workstream | Typical responsibility |
|---|---|
| Programme and Content | agenda, speakers, sessions, rehearsals, content approvals |
| Venue and Site Operations | venue, rooms, floorplan, access, setup, dismantle |
| Production and Technology | staging, AV, lighting, streaming, recording, technical delivery |
| Guest and Registration Operations | invitations, registration, delegate communications, onsite flow |
| Brand and Communications | identity, campaign, signage, content distribution, media |
| Hospitality and Catering | menus, dietary needs, service style, accommodation of guests |
| Transport and Logistics | transfers, parking, freight, storage, movement plans |
| Safety, Accessibility and Compliance | risk assessment, insurance, safeguarding, accessibility, licences |
| Commercial and Supplier Management | sourcing, quotes, contracts, purchase decisions, supplier coordination |

The catalog may merge or split these lanes based on event type. The planner
must be able to accept, rename, merge, split, deactivate, or add a lane, with
an activity entry explaining the decision. Existing service records are
reassigned rather than recreated.

### Step 4 — Review and shape services

An external service is a capability the event obtains from a venue, vendor,
agency, specialist, or managed-service provider. Each service becomes a small
service brief with:

- purpose and source scope;
- included work and exclusions;
- deliverables;
- requirements and acceptance criteria;
- owner and accountable workstream lead;
- internal accountable owner and external provider participants;
- timing, milestones, and dependencies;
- vendor/provider need and sourcing state;
- risks and mitigations;
- linked shared Budget line(s);
- tasks and due dates;
- conversation, files, decisions, and activity.

The service is the canonical unit of coordination. The list page is a view;
the service workspace is the place where the record is completed.

The planner may remove a conditional or inferred service only by recording a
reason. Removing an explicit service requires a scope decision or Concept
amendment, because it changes the approved promise.

### Step 5 — Assign the planning team

The lead planner assigns each critical workstream, internal responsibility,
and service to a real team member. Assignment is a domain change, not a
roster-only change. Responsibilities may remain unassigned while the event
team agrees ownership; they do not appear in any planner's My Work until that
assignment is made.

The assignee receives:

- an in-app notification;
- an email addressed to the target account/email, never the inviter;
- the event in their event/workspace list;
- the assigned service or work item in My Work;
- a link that resolves to the event after authentication or organization
  switching.

Adding, removing, and re-adding a planner emits explicit activity and
notification events. The recipient's list, notification inbox, and open page
update without a manual refresh. Removal revokes assignment access but keeps
history; re-addition is a new assignment event.

### Step 6 — Develop timing and dependencies

The planner reviews the timeline and dependency graph over the same service
records. The plan must identify:

- event milestones and immovable dates;
- service start and finish windows;
- prerequisites and handoffs;
- approval and procurement lead times;
- the critical path;
- tasks that must be completed before Control;
- draft Run of Show items that will be executed in Culmination.

Dependencies must reference domain records, carry a reason and criticality,
and pass graph validation. A visual arrow without a persisted relationship is
not a dependency.

### Step 7 — Source vendors and make commercial decisions

For vendor-dependent services, the planner opens the service workspace and
works through sourcing, proposals, selection, approval, contracting, and
assignment. Every vendor decision is attached to the service and recorded in
Activity.

The shared Budget evolves in place:

```text
Concept estimate → Coordination allocation → quote/commitment → Control variance
```

Coordination may create or revise allocations, link services to budget lines,
record quotes and commitments, and request the required approval. It must not
clone the estimate into a Coordination budget. The accepted Concept estimate
remains visible as the baseline and all variance is explainable.

### Step 8 — Resolve gaps and prepare the handover

The planner works from the canonical Readiness view. Each blocker links to the
record that can resolve it. Warnings remain visible and require an explicit
acknowledgement or decision; they do not disappear because a user opened the
page.

The Coordination plan is ready only when the following are true:

- Concept baseline is still locked and current;
- all explicit in-scope deliverables map to at least one service;
- every active workstream has a lead and every critical service has an owner;
- every critical service has a usable brief, timing, and acceptance criteria;
- dependencies are valid and critical-path gaps are resolved or accepted;
- vendor-dependent services have a provider decision or documented next action;
- critical services are linked to allocated shared Budget lines;
- required approvals are complete or explicitly handed to Control;
- coordination-critical tasks have owners and due dates;
- no unresolved blocker remains;
- all assumptions and exclusions are visible;
- draft operational outputs, including the Run of Show inputs, are linked.

The planner submits Coordination Readiness. The system stores a readiness
snapshot/version and the planner's decision. This is a gate, not a destructive
lock: stages remain navigable and approved records can be amended through the
change/decision workflow.

### Step 9 — Move into Control

When Coordination Readiness is complete, Overview and `/events` immediately
show Coordination complete and Control as the next lifecycle stage. Control
receives projections of the same workstreams, services, vendors, risks,
approvals, tasks, and Budget records. Nothing is copied into a new Control
plan.

The planner's next action is the Control Centre: govern exceptions, risks,
approvals, changes, and budget variance. Coordination remains available as the
delivery plan and can be revisited when a governed change is approved.

## 5. Domain invariants

These rules are part of the implementation contract:

1. One event has one Concept baseline version and one set of Coordination
   records projected across later stages.
2. Workstream and service generation is idempotent and baseline-versioned.
3. Every generated record stores provenance: baseline version, catalog version,
   source type, source section, source reference, and whether a planner
   accepted or changed it.
4. A service belongs to exactly one workstream at a time; moving it preserves
   identity, history, dependencies, tasks, files, comments, and budget links.
5. No active service may be orphaned from a workstream or owner at the
   Coordination gate.
6. Budget is one shared financial spine. Estimate, allocation, quote,
   commitment, variance, spend, and reconciliation are states or projections
   of the same financial records.
7. Notifications are projections of persisted assignment, decision, approval,
   and gate events. Email delivery never determines whether a change occurred.
8. Readiness is computed by the canonical stage-readiness engine; UI counters
   and stage status cannot invent a second formula.
9. Stage status is derived/reporting state. It does not make records disappear
   and it does not make the stage itself a hard lock.
10. Concept changes after approval require an explicit amendment and a new
    baseline. Silent edits invalidate Coordination provenance.

## 6. MVP boundary

### Required for Coordination MVP

- approved-baseline handover view;
- deterministic, idempotent workstream/service proposal generation;
- provenance and explicit/conditional/inferred/planner-added classification;
- planner review of workstreams and services;
- service workspace with requirements, deliverables, owners, timing,
  dependencies, tasks, files, conversation, activity, and budget links;
- team assignment with correct event visibility, notifications, email target,
  removal/re-addition behavior, and real-time cache updates;
- shared Budget projections for allocations, quotes, commitments, and approvals;
- vendor sourcing state and provider decision for critical services;
- timeline/dependency view over persisted records;
- canonical Coordination Readiness engine and gate;
- Overview and `/events` projections that reflect the derived lifecycle stage;
- audit history and permission tests for planner, team member, client, and
  vendor-facing records.

### Deliberately later

- advanced resource capacity planning;
- automated supplier price benchmarking;
- full procurement integrations;
- attendee-facing registration product;
- live event command centre and check-in;
- AI-generated final workstreams without deterministic validation and planner
  acceptance;
- complex change-order automation beyond the shared approval model.

## 7. Delivery slices

Implement vertically in this order:

1. **Handover baseline** — freeze/version the approved Concept input and expose
   provenance, scope, assumptions, exclusions, and accepted estimate.
2. **Proposal generation** — deterministic rules/catalog, conditional services,
   idempotency, preview, accept/reject/edit, and provenance.
3. **Workstream/service plan** — durable service briefs, ownership, tasks,
   dependencies, timing, and conflict-safe edits.
4. **Shared commercial flow** — service-to-budget links, quote/commitment state,
   approvals, vendor decisions, and variance visibility.
5. **Collaboration flow** — assignment events, event access, notifications,
   email routing, activity, and real-time projections.
6. **Readiness gate** — canonical checks, blocker deep-links, snapshot/version,
   submit/complete, and Control projections.
7. **End-to-end hardening** — permissions, optimistic locking, amendment paths,
   regression tests, and browser verification of the planner journey.

## 8. Definition of done

Given an approved event Concept, a lead planner can generate a proposal,
understand why every workstream and service exists, shape it into a plan,
assign two or more planners, see the same updates across accounts without
refreshing, allocate and approve spend through the shared Budget, source
critical vendors, resolve readiness blockers, complete Coordination, and see
the same records projected into Control with a complete activity history.

That is the Coordination journey we should implement before adding specialist
tools or redesigning the workflow again.
