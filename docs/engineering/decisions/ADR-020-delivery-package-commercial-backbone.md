# ADR-020: Delivery packages are the Coordination commercial backbone

**Date:** 2026-07-28  
**Status:** Accepted  
**Stage:** Coordination, projected through Control, Culmination, and Closeout  
**Supersedes:** ADR-017, ADR-018, ADR-019, and the capability/service/task
design dated 2026-07-27

## Context

Eventorch currently derives Coordination work from a Concept-stage budget
estimate. Budget headings, catalog services, planning-team assignments, and
tasks then meet through nullable references and reconciliation rules. This
reverses the real planning causality: money classifications create the work
instead of approved scope creating accountable delivery outcomes that money
constrains.

The resulting model also combines concerns that change for different reasons:

- a service lifecycle mixes procurement, delivery, acceptance, invoicing, and
  payment;
- mutable allocated/committed/paid fields compete with financial records;
- team membership, product permission, package accountability, and task
  assignment are treated as the same relationship;
- internal tasks are forbidden from belonging to an externally fulfilled
  outcome even when they are the planner's work required to source and accept
  that service;
- hardcoded capabilities act as both chart-of-accounts headings and delivery
  structure.

## Decision

Coordination is rebuilt around a new `DeliveryPackage` aggregate.

```text
Approved Concept scope
        ↓
DeliveryPackage
├── outcome, scope, provenance
├── delivery strategy
├── accountable owner and contributors
├── budget allocations and financial ledger
├── external ServiceEngagements where needed
├── WorkItems, Deliverables, milestones, dependencies
└── lifecycle status and independent health
```

A delivery package is the smallest outcome boundary that can be independently
owned, costed, scheduled, delivered, accepted, and closed. It is not a budget
line, reporting capability, provider contract, or task.

### Delivery strategy

Each package explicitly chooses one strategy:

```text
UNDECIDED · INTERNAL · EXTERNAL · HYBRID · CLIENT_DIRECT · SPONSORED · IN_KIND
```

An external or hybrid package may own one or more `ServiceEngagement` records.
An internal package owns no provider engagement. Client-direct, sponsored, and
in-kind packages remain visible operationally without fabricating spend under
the planner-controlled budget.

### Work versus output

- `WorkItem` is an action performed by a person. Package-scoped work includes
  preparing a brief, evaluating quotes, approving technical details,
  coordinating access, and accepting delivery.
- `PackageDeliverable` is an inspectable output with acceptance criteria.
- `ServiceEngagement` is an external provider relationship with its own
  sourcing, award, contract, provider-delivery, and acceptance lifecycle.

Tasks and external services are therefore not globally forced to be siblings.
They are different records that may legitimately meet beneath the same package.

### Money

Concept owns a client commercial guardrail: currency, target amount, ceiling,
and assumptions. A rough-order-of-magnitude projection may be displayed for
feasibility, but accepting a detailed service estimate is not a Concept gate.

Coordination owns the first executable commercial baseline:

```text
CommercialBudget
├── authorised amount and contingency
├── PackageAllocations
├── immutable CommercialBaselineVersions
└── CommercialLedgerEntries
    ├── PACKAGE_ESTIMATE
    ├── SUPPLIER_QUOTE
    ├── COMMITMENT
    ├── INVOICE
    ├── PAYMENT
    ├── CREDIT
    ├── BUDGET_TRANSFER
    └── BUDGET_CHANGE
```

Allocated, quoted, committed, invoiced, paid, outstanding, forecast, and
variance totals are projections calculated from allocations and ledger
entries. They are never competing editable totals.

Cost categories remain optional reporting classifications. They do not create
packages or decide which services an event needs.

### People

`EventTeamMember` remains the roster and access identity. Accountability is a
separate `PackageAssignment`:

```text
ACCOUNTABLE · RESPONSIBLE · CONTRIBUTOR · REVIEWER · OBSERVER
```

An active package has exactly one accountable team member. Approval authority
comes from an approval policy/request, not from a static assignment label.
Product permissions remain separate from package roles.

### Lifecycle placement

- **Concept:** intent, scope boundaries, assumptions, success measures, and
  commercial guardrail are approved.
- **Coordination:** scope is decomposed into packages; strategy, ownership,
  estimates, allocations, sourcing, tasks, deliverables, dependencies, and the
  executable baseline are established.
- **Control:** changes, commitments, forecasts, approvals, and exceptions are
  governed against the Coordination baseline.
- **Culmination:** the same packages and deliverables are executed and accepted.
- **Closeout:** invoices, payments, final acceptance, reconciliation, supplier
  performance, and learning close the same records.

No stage copies a package or its commercial history.

## Aggregate boundaries

```text
EventLifecycle       stage state and gates
ConceptBaseline      approved intent, scope, assumptions, guardrail
CoordinationPlan     package portfolio and baseline version
DeliveryPackage      outcome, strategy, ownership, delivery controls
CommercialBudget     authorisation, allocations, ledger, baselines
ServiceEngagement    provider sourcing through acceptance
PlanningTeam         roster, access, availability
Approval/Change      controlled decisions with immutable snapshots
```

Cross-aggregate references use identifiers. Application services own
multi-aggregate invariants and transaction boundaries.

## Invariants

1. An active package has exactly one active `ACCOUNTABLE` assignment.
2. Every package belongs to exactly one event and one Coordination plan.
3. An assigned member must belong to that event's active planning team.
4. A package cannot become ready without outcome, scope, strategy, owner,
   target timing, deliverables, and explicit budget treatment.
5. Controlled-budget allocations cannot exceed the authorised amount less
   contingency without an approved budget change.
6. Commercial ledger entries are append-only; corrections use a reversing or
   superseding entry.
7. Commitments require an authorised provider award, approved direct purchase,
   or another explicit commitment authority.
8. Task completion does not accept a package. Required deliverables must be
   accepted explicitly.
9. Scope changes after Concept approval enter the change workflow before
   package, allocation, or schedule mutations become baselined.
10. Capability/category classification never creates delivery scope.

## Consequences

- The current capability-driven generator, service workspace, budget bridge,
  service task/deliverable workflows, and direct service-owner assignment are
  replaced rather than adapted.
- Existing identity, tenancy, lifecycle, generic collaboration, file, activity,
  notification, and approval foundations may be reused where their contracts
  remain valid.
- Applied Flyway migrations remain immutable. Replacement tables arrive through
  forward migrations; obsolete active code is quarantined only after the new
  vertical workflow is verified and no supported path depends on it.
- The replacement is intentionally introduced as a new bounded context so old
  nullable relationships cannot constrain the new invariants.

