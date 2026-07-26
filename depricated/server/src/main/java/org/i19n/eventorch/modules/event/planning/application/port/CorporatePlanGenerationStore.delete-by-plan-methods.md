# Quarantined: the `delete*ByPlanId` methods on `CorporatePlanGenerationStore`

**Original path:** `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/port/CorporatePlanGenerationStore.java`
(and its adapter, `.../infrastructure/repository/CorporatePlanGenerationStoreAdapter.java`)

**Quarantined:** 2026-07-25 · **Reason:** unreachable after ADR-018

> Quarantined material is invalid as guidance. Do not reintroduce these methods
> or the pattern they encode. See `CLAUDE.md`, "Deprecated material".

## What they were

Four bulk-delete methods used by Coordination plan generation to clear a plan's
rows before rebuilding them from a new Concept baseline:

```java
void deleteWorkstreamsByPlanId(UUID planId);
void deleteServicesByPlanId(UUID planId);
void deleteDependencyEdgesByPlanId(UUID planId);
void deleteRiskItemsByPlanId(UUID planId);
```

`deleteWorkstreamsByPlanId` was already dead before this change — it had zero
callers, and its javadoc ("Deletes generated workstreams before rebuilding from a
new Concept baseline") described behaviour that had stopped happening when
workstream persistence switched to merging.

## Why they are invalid

They implemented rebuild-on-regenerate. That destroyed planner work on every
re-approved Concept:

- Services were deleted and recreated with fresh `UUID.randomUUID()`. Proposals,
  financial records, deliverables, approvals and tasks all reference a service by
  id, so a single Concept amendment silently destroyed the planner's commercial
  history along with their scoping.
- Planner-drawn dependency edges (coded `DEP-001`) were deleted along with the
  derived ones, and only the derived half was recreated.
- Planner-raised risks — converted from unanswered brief questions, carrying a
  null `risk_code` and referenced by an `OpenItemServiceConversion` row — were
  deleted, leaving those conversion records pointing at nothing.

## What replaced them

Reconciliation on natural keys, preserving the existing primary key so every
foreign key survives:

| Aggregate | Key | Rows the refreshed baseline no longer covers |
|---|---|---|
| Service | `(planId, serviceCode)`, both stored code forms | flagged `NEEDS_REVIEW`, never deleted |
| Dependency edge | `dependencyCode` | derived edges pruned; `DEP-` edges untouched |
| Risk | `riskCode` | derived risks pruned; null-code risks untouched |

Derived rows are pruned individually — `deleteDependencyEdge` and
`deleteRiskItem` — rather than by clearing the plan, precisely so planner-authored
rows in the same table survive.

See commits `c5cf84c` and `3f6caf0`, and
`docs/engineering/decisions/ADR-018-control-account-budget-model.md`.
