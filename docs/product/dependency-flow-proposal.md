---
status: draft
---

# Package and service dependency flow

This is a proposal for discussion, not an approved implementation design. It is based on the current working tree on `refactor/coordination-package-operating-model` and authenticated Chrome inspection on 14 September 2026. No application behavior or event data was changed for this review. `ai-sdlc status` reports that lifecycle state is not initialized; no gate approval is claimed.

## Authenticated Chrome observations

Inspected the Access Bank SME Growth and Innovation Forum 2027 event: Timeline & Dependencies in graph and timeline modes, expanded services, service-node selection, the package's Decisions & dependencies tab, the Services list, and the Security service workspace. Also inspected Northwind's empty timeline state.

- Access Bank has one package, Venue & site readiness, containing Venue hire, Security, and Insurance compliance, with zero recorded dependencies. The page nevertheless tells the planner to add blockers between packages. There is no eligible second package: zero package dependencies must be a valid state, and service sequencing must work within one package.
- Expanding services draws membership connectors underneath the package. Selecting Security replaces the package inspector with the generic instruction to choose a package. It does not open service dependency controls.
- The package inspector says the entire package must finish before another can begin. It offers a package selector and reason field, with no service selector or handoff-stage choice.
- Timeline mode shows the package bar for 30 September–31 October 2026, with no service rows. The event itself is in March 2027. Dates are recorded data, not proof of an error, but the timeline needs a reliable way to reach the event milestone as well as package work.
- The package's Decisions & dependencies tab places Package decisions and Add decision first. Dependency creation routes to the separate fullscreen plan; it cannot be completed within the package tab.
- The Security service workspace shows sourcing, supplier lifecycle, commercial records, and deliverables, with no dependency section. Its target delivery is 31 October 2026; procurement progress is not a schedule for service execution.
- Northwind has no packages and shows Nothing to sequence yet. No populated multi-package dependency graph was available in these two events.

The inspected Access Bank network list showed successful responses, including Coordination workspace and readiness requests. The console check after these journeys returned no warnings or errors. Creating, satisfying, waiving, and rescheduling dependencies were not exercised; no test records were added. This is an expert walkthrough, not representative-user validation.

## Problem found in the implementation

- The Coordination planning canvas persists package-to-package dependencies only. Expanded service nodes are connected to their package to show membership; they do not implement service-to-service dependencies.
- Drawing an edge immediately creates an FS (finish-to-start), blocking, high-criticality package dependency, without first capturing its condition. The inspector's Add blocker flow also fixes these values.
- A separate Package decisions workflow creates, assigns, resolves, or waives decisions. These decisions affect package acceptance and Coordination readiness, so removing the panel alone would leave invisible blockers.
- Package acceptance checks active blocking dependencies on both incoming and outgoing edges. This can hold up the enabling package even though its job is to release downstream work.
- The timeline model selects a longest duration-weighted chain from active edges without distinguishing FS, SS, FF, and SF or excluding nonblocking edges. This is insufficient evidence for the current critical-path claim.
- Coordination services currently expose a target delivery date, not start and finish timestamps. Full service scheduling needs explicit timing data; it cannot be derived honestly from provider procurement status.

Evidence: `package-planning-workspace.tsx`, `package-service-node.tsx`, `package-planning-model.ts`, `package-decisions-dependencies-panel.tsx`, `DeliveryPackageCommandService.java`, `CoordinationCommercialQueryService.java`, and `CoordinationReadinessEvaluator.java`.

## Recommended model

A dependency says: **this work needs this condition from that work before it can start or finish**. Its direction is always provider → dependent. Package membership is a separate relationship.

| Relationship | Meaning | Example |
| --- | --- | --- |
| Package → package | A condition supplied by one package enables a defined stage of another package | Venue & site supplies confirmed access before Production can start site setup |
| Service → service | A condition supplied by one service enables a defined stage of another service | Rigging supplies an inspected rig before Lighting can start installation |
| Package contains service | Ownership and grouping; imposes no dependency | Production contains Rigging and Lighting |

Service dependencies can exist within a package or across packages in the same event. Do not add mixed package-to-service links in this first flow. If a package handoff actually concerns one specific service, record that service relationship and show it in the package overview.

A cross-package service dependency appears as a derived package summary, such as “Production is waiting on Venue: 2 service handoffs.” It must not create an additional hard package dependency or gate every service in the receiving package. Explicit package dependencies and service-derived summaries need distinct labels and drill-down. Opposite directions between package summaries are possible when different services exchange handoffs; that alone is not an executable cycle.

## Creating a dependency

1. Enter from Timeline & dependencies, a package's Dependencies tab, or a service's Dependencies section.
2. Choose Package relationship or Service relationship. Contextual entry preselects the current package/service as the dependent, using the phrase “This work depends on.”
3. Select the enabling package/service. Service search shows the parent package to distinguish repeated names.
4. Define the required handoff in plain language. Optionally link its existing deliverable/acceptance record. Do not create a separate package decision to explain the dependency.
5. Choose the dependent stage affected: start or finish. Default to “Cannot start until the required handoff is ready.” Advanced scheduling can expose start/start, finish/finish, and start/finish constraints once the necessary timing data exists.
6. Choose whether it blocks that stage or only provides a warning. Record the supplying owner, needed-by time/date, and any required delay after the handoff. Default the owner from the supplying service coordinator or package lead where valid.
7. Preview a sentence: “Lighting installation cannot start until Rigging's inspected rig is ready; needed by 14 September, 10:00.” Show affected downstream work and any timing conflict.
8. Save once. The graph, timeline, package view, and service view display the same relationship. Drawing between graph nodes opens this same editor with endpoints prefilled.

## Following the work

- Each package/service shows **Waiting on** and **Enables**, with the condition, counterpart, owner, needed-by date, and next action.
- Relationship lifecycle: Active, Satisfied, Waived. Operational signals are separate: Waiting, Ready, At risk, Blocked, or Timing unknown. An active future dependency is not automatically a current blocker.
- A linked accepted deliverable supplies evidence that the handoff is ready. For an unlinked condition, an authorized supplying owner records evidence that it is ready. Additional receiving-side acceptance is needed only when explicitly specified for that handoff.
- Evidence changes, reopened deliverables, cancellations, and moved dates trigger reevaluation. Preserve who changed what and when; do not silently retain a previously satisfied condition after its evidence is invalidated.
- A waiver needs a reason and authorized actor, and remains in history. Cancelling a service does not satisfy its outgoing obligations; unresolved handoffs require reassignment, replacement, or waiver.
- Incoming constraints govern only their named start/finish stage. Outgoing dependencies describe obligations to other work and do not independently prevent the provider's own acceptance.
- Package plan approval checks that dependencies are owned, defined, and schedulable. Future delivery handoffs need not already be completed to approve the plan.

## Timeline and dependency page

Use one shared data source with Timeline and Dependencies views, and a Packages/Services scope selector. Package timeline rows expand into service rows. The dependency list is a complete keyboard-accessible alternative to drawing connections. Group service nodes inside their owning package or use a parent label; reserve arrows for real dependencies instead of drawing package-membership edges that resemble sequencing.

With one package, offer service sequencing and explain that package relationships need another package. With several independent packages, show No dependencies recorded without demanding artificial blockers. Always allow a valid plan with no dependencies. Provide Jump to event and Fit plan so the event date remains reachable even when package dates are months earlier.

Selecting a row, bar, or connector opens the same inspector. It shows the handoff, timing rule, owner, evidence, and affected work. Keep one primary Add dependency action; place suggestions behind a secondary action. Suggestions are drafts until reviewed and never become automatic blockers.

Unscheduled services belong in a clearly labeled unscheduled area. A target delivery date alone can be shown as a milestone, not an invented duration bar. Event-day sequencing needs event-timezone-aware timestamps and minute/hour delays; date-only records must remain explicitly less precise.

When dates change, calculate conflicts and preview proposed downstream shifts. Do not silently move approved dates. Only claim a critical path after timing rules, durations, calendars, and slack are implemented consistently; otherwise label the result as a dependency chain with timing conflicts.

## Removing Package decisions

Remove the dedicated decision tab content, creation/resolution dialogs, hooks, notifications, decision-specific readiness/acceptance checks, and links into that workflow. Rename Decisions & dependencies to Dependencies.

Preserve existing decision records as history. Review open records: a real handoff can be explicitly converted into a dependency, ordinary follow-up into a task, and obsolete items archived with a reason. Do not infer that every open decision is a dependency. Existing records must not remain hidden live blockers after the workflow is removed.

Package submission/review, deliverable acceptance, budget authorization, and supplier award approvals retain their own domain meaning. Removing the dedicated Package decisions feature does not remove those approvals.

## Implementation boundaries and validation

Extend the Coordination dependency model with typed package/service endpoints and handoff evidence, keeping service engagement IDs distinct from the older planning graph's service IDs. Preserve existing package edges through an explicit compatibility path. Share evaluation between readiness, acceptance, graph, and timeline so each surface reports the same result.

Validate endpoint type, event/tenant scope, existence, ownership, duplicate constraints, timing, and permissions on the server. Evaluate cycles in executable start/finish/handoff constraints, including explicit package gates and containment effects; do not treat package summary arrows as additional constraints. Serialize graph mutations per plan, or use an equivalent concurrency control, so simultaneous edits cannot both pass an outdated cycle check. Use versions for edits and preserve drafts on conflicts.

Suggested delivery order:

1. Review the proposed relationship semantics with the user using the completed Chrome observations and concrete package/service examples.
2. Define the shared relationship contract and migrate existing package edges without losing history.
3. Implement package dependency editor, direction-aware evaluation, and evidence lifecycle.
4. Add service relationships within/across packages and package summaries.
5. Connect the timeline and remove the Package decisions workflow with explicit handling of existing records.
6. Verify the real Chrome journeys, server authorization, concurrency, and migration compatibility.

Acceptance scenarios include: within-package Rigging → Lighting; cross-package service handoff affecting only the dependent service; explicit package handoff; future unmet dependency not blocking plan approval; provider acceptance releasing downstream work; changed evidence restoring a blocker; duplicate/cycle/concurrent creation rejection; read-only access; missing timing; waiver audit; and no hidden Package decision gate after removal.
