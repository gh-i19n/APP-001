# Collapse workstreams: capability → service | task

**Date:** 2026-07-27
**Status:** Superseded by ADR-020 on 2026-07-28
**Stage:** Coordination (5C model)

> Do not implement this design. The absolute `capability → service | task`
> sibling rule and budget-driven generation preserve the architectural problem
> ADR-020 replaces. This file remains only to explain the abandoned in-flight
> refactor.

## Problem

Coordination models delivery as three levels: capability → workstream →
service. The middle level does not earn its place.

Thirteen workstreams map onto the nine capabilities many-to-one, so the layers
disagree about what a unit of delivery *is*. The budget groups money by
capability; the Master Plan groups work by workstream; neither view can be
read against the other. Work that is bought from a vendor and work the event
team does itself are both modelled as "services under a lane", which forces
six lanes to exist purely as containers for internal work with no external
service at all.

The workstream lead structure compounds this: a lane needs an owner, but a
lane is not a real accountability boundary — the money is accountable at the
capability, and the work is accountable at the item.

Two capabilities turn out to hold no real delivery work once the layer is
examined, and the catalog is thinner than it appears: 27 services covering
only five of the nine capabilities, plus 27 responsibilities that nothing has
ever generated. The refactor resolves all of it.

## Goal

Two levels, and a clean separation between internal and external work:

```
Capability (7 — see below; already the budget heading)
├── Service — external. Bought from a provider. Has a budget line.
└── Task    — internal. Owned by the event team. No money attached.
```

Services and tasks are **siblings, never nested**. A task never lives inside a
service and a service never lives inside a task. They are different kinds of
work with different owners, not a hierarchy. The only place they meet is a
person's My Work list, where someone may hold both.

## Non-goals

- Reworking how budget lines carry money. Lines keep their capability, amount,
  and estimate provenance; only the set of capabilities narrows (below).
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

The catalog's surviving responsibilities become tasks — 60 of the 66, after
the 6 belonging to the two removed capabilities are dropped. They remain
`WorkItem` rows,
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
   their correct capability, except `governance-voting`, whose capability is
   being removed; its responsibilities are dropped with it.
2. **`spokesperson-prep` is service-keyed**, which the sibling rule forbids.
   Procuring a spokesperson and prepping one are independent work: the service
   stays, and its 3 responsibilities become tasks under Marketing & Comms,
   beside the service rather than inside it. This is the sibling rule working
   as intended, not a compromise.

The 6 tasks belonging to the two removed capabilities are dropped. Team &
Delivery's 3 are kept — confirming shift cover and briefing the on-site team
are real internal work with no service equivalent.

Closeout's 5 tasks are kept and move to **Team & Delivery** — settling
supplier accounts, reconciling final spend, running the debrief, reporting
against objectives, and closing guest-data obligations are the event team's
own work, and Team & Delivery is the capability that owns internal delivery.

**Nine capabilities become seven.** `EVENT_DEFINITION` and
`COMMERCIAL_AND_PROCUREMENT` are removed from `EventCapability` entirely.

Both existed only to hold tasks that duplicate work already tracked elsewhere.
Event Definition's tasks — maintain the stakeholder map, define decision
rights, manage the approval cadence — describe the Concept stage that has
already happened; the plan does not need a copy of its own authoring.
Commercial & Procurement's tasks — define the procurement plan, manage
quotation and supplier evaluation, govern contract decisions — *are* the
service lifecycle, already carried per service by proposals, approvals, and
collaboration.

Neither holds a catalog service, so removing them costs no external work.
Contingency and supplier spend move to **Risk & Compliance**, which keeps that
money in the chart of accounts under a heading that owns real services.

The remaining seven:

| Capability | Services today | Action |
|---|---|---|
| Programme & Experience | 12 | unchanged |
| Venue & Production | 6 | unchanged |
| Marketing & Comms | 6 | unchanged |
| Guest Management | 2 | unchanged |
| Hospitality & Travel | 1 | add ground transport, accommodation booking |
| Risk & Compliance | 0 | add event security, event insurance, medical cover |
| Team & Delivery | 0 | task-only — crew and closeout are the team's own work |

Team & Delivery is the one capability holding tasks and no services: crew and
closeout are the event team's own people and work rather than a purchased
capability. The UI must render that as a normal state, not an empty section.

**Replacing the fallback capability.** `EVENT_DEFINITION` is currently the
catch-all where unclassifiable costs land — `CostCategoryClassifier` returns
it when no keyword matches, and `BudgetEstimateAnalyzer` uses it for a line
with no capability. Routing those to Risk & Compliance instead would pollute a
real heading with noise. Unclassified lines therefore carry a **null**
capability and surface as uncategorised, which `BudgetCategoryDefaults`
already renders as "Uncategorised". An unclassifiable cost is a state to show
the planner, not to file under a heading that happens to be alphabetically
convenient.

The new services for Hospitality & Travel and Risk & Compliance are not
optional polish: without them the AI matching rule below cannot hold, because
two of the seven capabilities would have nothing to match against.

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

The Workstreams tab becomes seven capability sections mirroring the budget
page's layout without the money, with richer per-item detail. Each section
shows two independent lists:

- **Services** — name, owner, readiness, status
- **Tasks** — title, assignee, status

Side by side, not nested, reflecting that they are siblings.
`WorkstreamResponsibilityBoard` is replaced by a `CapabilityBoard` composing
the same `@eventorch/ui` primitives.

### Chart of accounts and tooling

Removing two capabilities reaches beyond the enum:

- **Cost categories.** V115 seeds a `cost_categories` row per capability and
  V116 wires lanes to them. A new migration retires the `EVENT_DEFINITION` and
  `COMMERCIAL_AND_PROCUREMENT` rows and repoints contingency and supplier
  spend at `RISK_AND_COMPLIANCE`. Applied migrations are never edited.
- **`CostCategoryDefaults`.** Its constants mirror the enum exactly, an
  identity rather than a lookup, so the two removed constants go.
  `forLegacyCapability` keeps returning null for a capability that was never
  set.
- **`ToolRegistry`.** Four tool registrations key to the removed capabilities
  (BriefDocument, EventBudget, Proposal, and one unnamed). They move to the
  nearest surviving capability rather than being deleted — the tools
  themselves are still needed.
- **`CostCategoryClassifier` and `BudgetEstimateAnalyzer`** return null
  instead of the former catch-all, per the fallback rule above.

### The delivery-lead role

`EventRole.WORKSTREAM_LEAD` is a permission tier, not a label: it grants
EDIT_PLAN and sits between `LEAD_PLANNER` and `SERVICE_OWNER`. The tier still
has a job once lanes are gone — somebody below the lead planner needs to edit
the plan — so it is **renamed `DELIVERY_LEAD`**, keeping identical rights and
position. 19 references across backend and client update with it; no
permission behaviour changes, and existing team members keep working.

This is distinct from the workstream *lead* (`lead_team_member_id` on the
Workstream row), which is removed outright along with the entity.

### Progress and readiness

`ProgressCalculator.planProgress` averages per workstream and returns null
when there are none; it re-bases on capability, averaging across capabilities
that hold any service or task. `PlanReadinessEvaluator`'s workstream checks
become capability checks.

`CloseoutChecklistEvaluator` is unchanged: it reads `ServiceTask` and
`WorkItem` directly and never referenced workstreams.

## Data flow

```
Brief → Understanding → Budget estimate (AI, matched against catalog)
      → Budget lines (capability + amount)
      → Generation: capability → services (budget-scoped) + tasks (unconditional)
      → Master Plan: 7 capability sections
```

## Error handling

- **Budget line with no capability** — now the destination for unclassifiable
  costs that previously fell through to Event Definition. Rendered
  "Uncategorised", surfaced rather than guessed at.
- **Estimate line matching no catalog service** — flagged uncatalogued via the
  existing resolution path.
- **Capability with tasks but no funded service** — expected and correct for
  Team & Delivery. The section renders with tasks only, not as an empty or
  error state.
- **Budget line naming a removed capability** — cannot occur: the database
  holds no budget lines, and the enum values are gone before any are written.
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
