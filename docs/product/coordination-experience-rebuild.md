# Coordination experience rebuild

## Purpose

Make Coordination a single, dependable planning journey. A Lead Planner can
create packages and approve a coherent delivery plan; each Package Lead can
prepare the package they own; contributors can complete assigned work; and
everyone can recover from a blocked, returned, unaffordable, or incomplete
plan without guessing where to go next.

## Product rules

1. **Package lifecycle is workflow-owned.** A package moves through Draft,
   Submitted for review, Approved for the plan, then Control. Users do not edit
   the stage from a settings form.
2. **Package condition reflects its underlying work.** The package condition is
   derived from service commitments, tasks, deliverables, and package-level
   reports. A blocked or overdue child item affects the package condition, but
   normal future work does not. The condition never changes the package's
   approval or lifecycle state.
3. **Provider commitments are part of package readiness.** Before a Package
   Lead submits an externally delivered package for review, each required
   provider arrangement must have confirmed terms. A contract makes the service
   ready for the event; it does not mean the service has been performed or
   accepted.
4. **Every attention state has one explanation and one useful route.** A
   completed check is never presented as a button. A blocked item routes to its
   blocked task, decision, date, budget, or supplier record.
5. **The Package Lead prepares; the Lead Planner reviews.** The Lead Planner
   creates and assigns the package, the Package Lead submits it, and the Lead
   Planner either returns it with a reason or approves it.
6. **Control compares changes; it does not replay Coordination setup.** Once
   the event is in Control, the package screen shows current delivery status
   and routes material changes to Control.

7. **Package approval and event handover are separate gates.** Lead Planner
   approval locks that package's plan immediately, while Coordination remains
   open for the rest of the event plan. The assigned Package Lead can reopen an
   approved package from its workspace notice; it returns to draft and must be
   submitted and approved again. Event governance retains a separate reopen
   action. Once all coordination checks pass, the Lead Planner hands the event
   plan to Control; delivery progress and package condition updates do not
   change the approved plan.

## Vocabulary

| Concept | Product wording |
| --- | --- |
| Delivery strategy | Internal team, External supplier, Internal team + supplier, Client-managed, Sponsor-provided, In-kind contribution |
| Funding source | Event budget, Client budget, Sponsor funding, In-kind contribution, Internal resource |
| Package lifecycle | Being prepared, Submitted for review, Approved for the plan, In Control |
| Package condition | On track, Needs attention, Blocked |
| Supplier state | RFP not started, RFP being prepared, In market, Award approval pending, Supplier awarded and committed |

## Journey and recovery

| Actor | Main action | Success | Recovery |
| --- | --- | --- | --- |
| Lead Planner | Create and assign a package | Package Lead receives the assignment | No eligible lead routes to People; package remains uncreated |
| Package Lead | Complete package plan and submit | Package becomes Submitted for review | Each gap identifies the missing record and opens that workspace area |
| Lead Planner | Review package | Approves it for the event plan | Return for changes requires a note and reopens the package for its lead |
| Package Lead | Report a package condition | The condition is visible to the team and Control | A child issue opens its source service, task, output, or decision; package lifecycle remains unchanged |
| Supplier coordinator | Progress an RFP | Supplier status and commitment are visible in Control | A missed response deadline keeps its shortlist and offers Add vendors or Extend deadline; it is also visible as a Control exception |
| Lead Planner | Approve Coordination baseline | Control starts from a recorded plan version | Readiness names every blocking item and its owner; no completion action is available before approval |

## Delivery slices

1. Remove manual lifecycle editing and correct the Coordination vocabulary.
2. Replace the generic readiness card with a state-aware action panel that
   points only to incomplete work.
3. Give returned, blocked, missing-budget, no-permission, load-error, and
   concurrent-update states a persistent recovery route.
4. Make Master Plan and package workspace display the same lifecycle and condition
   language.
5. Validate the role journeys in Chrome: package creation, assignment,
   preparation, return for changes, approval, supplier delay, and Control
   handover.

## Acceptance criteria

- A stage cannot be changed from package settings.
- A completed condition is never displayed as a primary action.
- A Package Lead and a Lead Planner see different, role-appropriate next
  actions.
- A package in Control no longer presents Coordination approval instructions.
- Funding and delivery choices use short, mutually understandable labels.
- Every visible blocked or incomplete state identifies the responsible action
  or the actor who can resolve it.
