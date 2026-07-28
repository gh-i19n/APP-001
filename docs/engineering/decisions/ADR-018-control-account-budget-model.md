# ADR-018 — Budget, workstreams, and services as a control-account model

> **Status: Superseded by
> [ADR-020](./ADR-020-delivery-package-commercial-backbone.md) on 2026-07-28.**
> This document remains historical context only and must not guide new
> implementation.

- **Status:** Accepted
- **Date:** 2026-07-25
- **Supersedes:** ADR-017 in part (see *Relationship to ADR-017*)

## Context

A planner reported that the Budget page and the Master Plan disagreed. Budget
showed "Venue & Production" holding two services; Master Plan showed "Venue &
Site Operations" holding one. Both were correct, which was the problem.

Three independent vocabularies described one set of facts:

| Concept | Vocabulary | Where |
|---|---|---|
| `EventCapability` | 9-value Java enum | `budget_lines.capability_type` |
| Catalog workstream slug | 11 shared + ~13 subtype | `workstreams.workstream_code` |
| `ServiceCategory` | 20-value enum, stored free-text | `service_requirements.category` |

Nothing joined capability to workstream. `workstreams.capability_type` existed
(added by `V78`) but **was never written by any code path** — it was read into
two API responses and serialised as `null` forever. `ServiceRequirement` carried
no capability at all, only a free-text category that five code paths defaulted to
the literal `"OTHER"`, which is not one of the nine.

The gate deciding whether a service was generated at all,
`capabilityMatchesCategory`, was many-to-many and therefore ambiguous:
`EVENT_TECHNOLOGY` was claimed by two capabilities, `MEDIA_PHOTO_VIDEO` by two,
`SECURITY_AND_ACCESS_CONTROL` by two. A budget line could fund a service whose
own lane reported under a different heading — money shown under Programme on one
screen paying for work shown under Production on the other.

Two further defects surfaced during investigation and are recorded here because
they shaped the design:

- Regeneration after a re-approved Concept **hard-deleted every service row** and
  recreated it with fresh random ids, orphaning proposals, financial records,
  deliverables and approvals. Workstreams and responsibilities in the same commit
  already merged; only services rebuilt.
- `TEAM_AND_DELIVERY` held real budget with **no workstream able to spend it**.

## Decision

Adopt the control-account model from earned-value practice (ANSI/EIA-748, PMBOK):

```
Cost category (chart of accounts)      seeded table, org-extensible
   └─ Workstream           = CONTROL ACCOUNT   budget baselined here
        ├─ Budget line     = cost at that account
        │    ├─ Service    = WORK PACKAGE      allocation drawn from the line
        │    └─ remainder  = PLANNING PACKAGE  undecomposed, legitimate
        └─ Responsibility  = internal work, no external cost
```

Enforced invariants:

1. **A budget line belongs to exactly one workstream.** This is what makes an
   overrun attributable — a line spanning two lanes produces variance belonging to
   neither. Linking a service to a line in another lane is rejected.
2. **A cost category is a reporting rollup, never an independent input.** It is
   derived from the workstream, so the two screens cannot diverge.
3. **`sum(work package allocations) ≤ line.allocatedAmount`.** The difference is a
   planning package: money committed to the lane but not yet broken down. This is
   a normal mid-planning state, not an error.
4. **Regeneration merges; it never rebuilds.** Identity is preserved on the
   natural key so every foreign key survives.

### Chart of accounts as a table, not an enum

`cost_categories` (`V115`) replaces `EventCapability` as the classifier. A chart
of accounts is configurable per organization in every real finance system; nine
hardcoded values is not an industry standard. A null `organization_id` marks a
system-seeded default; a populated one is a tenant's own addition.

Seeded with the existing nine codes **deliberately**. Cost categories sit above
control accounts, so they must stay coarser than lanes — seeding finer categories
than there are lanes to spend them would recreate the gap this ADR closes. Because
the codes match the enum constants exactly, historical `capability_type` values
backfill one-to-one with nothing to guess.

### The funding gate

`capabilityMatchesCategory` is deleted. Two tiers replace it:

1. **Placed money** — matched on `budget_lines.workstream_id`. Precise, cannot leak
   across lanes; when it matches, nothing else is consulted.
2. **Unplaced money** — matched on the heading the service's *lane* reports under,
   plus the existing text-overlap fallback. Required because most lines stay
   unplaced until a planner decomposes an imported estimate.

Tier 1 keys on the **lane**, not the shared heading. Two lanes report under Venue
& Production, so keying on the heading would let one venue line generate
production services nobody budgeted for. Tier 2 is exact equality on one
vocabulary and is slightly *narrower* than the old switch, never broader.

### Crew & Staffing

Added as an internal-only lane under Team & Delivery, closing the one heading
that had no workstream. Internal by design: crew is usually the event team's own
people rather than a purchased capability, so its budget sits as a planning
package until decomposed. This matches how Commercial & Supplier Management and
Stakeholder Governance already work.

## Relationship to ADR-017

ADR-017 established that the imported shared budget drives Coordination
generation. **That remains in force.** This ADR supersedes one rule within it:

> "The relationship is budget-line-to-service, not budget-line-to-workstream. One
> line may fund services across several workstreams… `BudgetLine.workstreamId`
> stays unused."

A line funding several lanes is exactly what makes variance unattributable.
`budget_lines.workstream_id` is now the control-account link (`V116`). ADR-017's
"not addressed: no UI yet shows which budget line funds a given service" is also
now closed.

## Consequences

- Existing budget lines are backfilled to a control account where the mapping is
  unambiguous. Where a heading owns two lanes in the same event, the line is left
  **unplaced** for the planner rather than guessed at — filing real money in the
  wrong lane produces variance nobody can trace.
- `EventCapability` survives as a legacy read path only, bridged by
  `CostCategoryDefaults.forLegacyCapability`.
- Four `delete*ByPlanId` methods on `CorporatePlanGenerationStore` became
  unreachable once regeneration switched to merging.

### Verification note

The backend suite runs on **H2 with `flyway.enabled: false`** and Hibernate
`create-drop`. It never executes a migration, and the seeded chart of accounts
does not exist there. **A green `./gradlew check` proves nothing about migration
SQL.** Migrations in this series were verified by applying `V1`→`V117` to a
throwaway database on real Postgres, each file in one transaction as Flyway runs
them. That caught a defect the suite could not: the `V116` backfill used
`min(uuid)`, for which Postgres has no function.

## Not addressed

- `FinancialControlService` still groups its category rollups on the raw
  `budget_lines.category` string rather than the control account's cost category.
- The estimate import does not yet place lines on a lane, so tier 2 of the gate
  carries most events. A guided decomposition step at import is the intended fix.
- `ServiceRequirement.category` remains an unvalidated free-text column.
