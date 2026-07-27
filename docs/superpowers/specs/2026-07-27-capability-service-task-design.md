# Collapse workstreams: capability → service | task

**Date:** 2026-07-27
**Status:** Approved for planning
**Stage:** Coordination (5C model)

## Problem

Coordination models delivery as three levels: capability → workstream →
service. The middle level does not earn its place.

Thirteen workstreams map onto nine capabilities many-to-one, so the two layers
disagree about what a unit of delivery *is*. The budget groups money by
capability; the Master Plan groups work by workstream; neither view can be
read against the other. Work that is bought from a vendor and work the event
team does itself are both modelled as "services under a lane", which forces
four lanes to exist purely as containers for internal work with no external
service at all.

The workstream lead structure compounds this: a lane needs an owner, but a
lane is not a real accountability boundary — the money is accountable at the
capability, and the work is accountable at the item.

## Goal

Two levels, and a clean separation between internal and external work:

```
Capability (9, from EventCapability — unchanged, already the budget heading)
├── Service — external. Bought from a provider. Has a budget line.
└── Task    — internal. Owned by the event team. No money attached.
```

Services and tasks are **siblings, never nested**. A task never lives inside a
service and a service never lives inside a task. They are different kinds of
work with different owners, not a hierarchy. The only place they meet is a
person's My Work list, where someone may hold both.

## Non-goals

- Changing the budget model. `EventCapability` and budget lines stay as they
  are; this refactor makes the plan agree with the budget, not the reverse.
- Preserving workstream leads. The structure is removed deliberately.
- Data migration. The database holds zero workstreams, services, budget lines,
  and responsibilities, so this is a clean-slate change (verified 2026-07-27).

## Design

### Removed

`Workstream` entity, `workstreams` table, `WorkstreamRepository`,
`WorkstreamResponsibilityService`, `WorkstreamLookupPort`, the workstream
DTOs, `WorkstreamTemplate`, `WorkstreamDefinition`, and
`CorporateEventCatalog.SHARED_WORKSTREAMS`. The `lead_team_member_id` column
goes with the layer.

### Service

`ServiceRequirement` survives intact — provider, readiness, lifecycle,
proposals, and approvals are the bulk of the existing value and none of it
moves. One field changes: `workstreamId` (a string slug) is replaced by
`capabilityType` (`EventCapability`), the same enum the budget line already
carries.

All services are external. There is no internal service.

### Task

The catalog's 66 responsibilities become tasks. They remain `WorkItem` rows,
so My Work, assignment, comments, and notifications keep working unchanged.
Two field changes: `contextType` becomes `TASK` (from
`WORKSTREAM_RESPONSIBILITY`), and `parentContextType` becomes `CAPABILITY`
with the capability as the parent.

A task has no `serviceId` and never will. Its only parent is its capability.

### Catalog

`EventCatalogEntry` carries `capability` directly instead of `workstreamSlug`.
Responsibilities become a flat `Map<EventCapability, List<TaskDefinition>>`.

Two existing defects are fixed as part of the move:

1. **Nine orphaned responsibility groups** (`media-pr`, `booth-floor-plan`,
   `awards-protocol`, `product-demo-messaging`, `entertainment-stage`,
   `governance-voting`, `learning-design`, `facilitator-mgmt`,
   `exhibitor-management` — 27 responsibilities) key to slugs that are neither
   a lane nor a service, so nothing generates them today. They are re-keyed to
   their correct capability.
2. **`spokesperson-prep` is service-keyed**, which the sibling rule forbids.
   Its 3 responsibilities become tasks under Marketing & Comms, beside the
   service rather than inside it. The explicit link between them is lost by
   design.

**New services for gap capabilities.** Four capabilities have zero catalog
services today, yet real events buy from them:

| Capability | Today | Action |
|---|---|---|
| Programme & Experience | 12 | unchanged |
| Venue & Production | 6 | unchanged |
| Marketing & Comms | 6 | unchanged |
| Guest Management | 2 | unchanged |
| Hospitality & Travel | 1 | add ground transport, accommodation booking |
| Risk & Compliance | 0 | add event security, event insurance, medical cover |
| Commercial & Procurement | 0 | task-only — procurement is the team's own work |
| Event Definition | 0 | task-only — nobody buys governance |
| Team & Delivery | 0 | task-only — crew is the team's own people |

Commercial & Procurement is task-only despite holding budget: the money it
carries funds *other* capabilities' purchases, while the procurement work
itself — running the tender, negotiating, contracting — is the event team's.
Three of nine capabilities therefore hold tasks and no services, which the UI
must render as a normal state rather than an empty section.

Without this the AI matching rule below cannot hold: there is nothing to match
against for a third of the catalog.

### Generation

`budgetScopedWorkstreams` is removed. Generation becomes:

- For each approved budget line, resolve its capability, and emit the catalog
  services that capability funds.
- For each capability present in the plan, emit every task defined for it.
  Tasks are unconditional — internal work is not purchased, so it does not
  depend on a budget line existing.

De-scoping moves down one level: the rule now in
`archiveLanesTheBudgetNoLongerFunds` applies to services instead of lanes —
flag, never delete, and never de-scope an item carrying planner commitment.

### AI matching

`BudgetEstimateAnalyzer` receives the catalog's service list for the target
capability and maps each estimate line to a catalog slug, returning null when
nothing fits. Unmatched lines still produce a budget line flagged
uncatalogued; the existing `UncataloguedResolution` path handles them. This is
a prompt and mapping change, not new machinery.

### Master Plan UI

The Workstreams tab becomes nine capability sections mirroring the budget
page's layout without the money, with richer per-item detail. Each section
shows two independent lists:

- **Services** — name, owner, readiness, status
- **Tasks** — title, assignee, status

Side by side, not nested, reflecting that they are siblings.
`WorkstreamResponsibilityBoard` is replaced by a `CapabilityBoard` composing
the same `@eventorch/ui` primitives.

### Progress and readiness

`ProgressCalculator.planProgress` averages per workstream and returns null
when there are none; it re-bases on capability, averaging across capabilities
that hold any service or task. `PlanReadinessEvaluator`'s workstream checks
become capability checks.

## Data flow

```
Brief → Understanding → Budget estimate (AI, matched against catalog)
      → Budget lines (capability + amount)
      → Generation: capability → services (budget-scoped) + tasks (unconditional)
      → Master Plan: 9 capability sections
```

## Error handling

- **Budget line with no capability** — already possible today; the line is
  uncategorised and funds no service. Surfaced, not guessed at.
- **Estimate line matching no catalog service** — flagged uncatalogued via the
  existing resolution path.
- **Capability with tasks but no funded service** — expected and correct for
  Event Definition, Team & Delivery, and Commercial & Procurement. The section
  renders with tasks only, not as an empty or error state.
- **Service de-scoped while holding commitment** — left active and flagged,
  never silently removed.

## Testing

Per the workflow rule, tests are logged in `.ai/state/awaiting-tests.md` and
not written until the owner confirms the implementation works and selects
which to author. Candidates:

- Catalog: every service resolves to a capability; every task group keys to a
  real capability; no orphans remain.
- Generation: services scope to funded capabilities; tasks emit regardless of
  funding; de-scoped services flag rather than delete.
- Progress: plan progress spans capabilities, not lanes.
- UI: capability section renders services and tasks as independent lists.

## Risks

- **Large diff.** 39 backend and 52 client files reference workstreams. The
  owner chose a single change over phasing; the app will not build mid-flight
  until the pass is complete.
- **Authored catalog content.** New services for the gap capabilities are
  judgement calls about what corporate events genuinely purchase, and should
  be reviewed as content, not just code.
