# Editable Planning Workspace — Slice A: "Shape & Sign-off" — Design

**Date:** 2026-06-01
**Status:** Approved for planning
**Sub-project:** B of 2 (the other being the catalog-driven CPM timeline, complete)
**Tier:** 1 of 3 (the "make the planning phase actionable" tier)

## Goal

Today the planning phase is an excellent **read-only cockpit**: it generates a
deterministic, catalog-driven plan and visualises it (CPM timeline, dependency graph,
risk matrix, readiness, plan checklist) — but a planner cannot *act*. Every view renders
data; the mutation hooks that exist are never called. This slice gives a planner the
first complete **decision loop**: shape services, clear open questions, and sign the plan
off — using the backend endpoints that already exist.

This is the first slice of Tier 1. Dependency editing, schedule override, and the
risk/budget/vendor domains are explicitly deferred to later slices.

## Non-goals (deferred)

- Adding or removing services (edit existing only). Add/remove belongs to PlanPatch
  (`ADD_SERVICE`/`REMOVE_SERVICE`) and needs confirm/undo + graph reconciliation.
- Dependency editing in the graph (add/remove edges).
- Schedule override / drag-to-reschedule (the CPM schedule is a live-computed view, not
  persisted; overriding it is its own design fork).
- Risk editing, budget line items, vendor/procurement, stakeholder register (Tier 2).
- Optimistic cache updates, undo, multi-user concurrency, soft-override approval.

## Decisions (from brainstorming)

| Decision | Choice |
| --- | --- |
| First slice | "Shape & sign off": edit services + clear open items + gated approval |
| Edit routing | **Mixed/pragmatic** — direct PATCH for service fields; issue resolution stays on the PlanPatch pipeline (audited) |
| Edit affordance | **Edit-mode toggle** — read-only by default, [Edit] → form → Save/Cancel |
| Edit surface | **Shared component** reused in the Services-tab sheet AND the graph node inspector |
| Approval gate | **Hard gate on the Plan Checklist** (definition-of-done), enforced client + server |
| Service scope | **Edit existing only** (no add/remove this slice) |
| Open items surface | **Dedicated "Open Items" panel** surfacing OPEN MissingField + PlanningIssue |
| Architecture | **Approach 1 — wire-and-reuse**: shared form + panel, existing hooks + a few new, invalidate-refetch, server-side gate |

## Architecture & data flow

The dashboard snapshot remains the **single source of truth**. Every planning view already
derives from it. Mutations therefore do not patch local state — they call an endpoint and,
on success, invalidate the snapshot query so every view re-derives (including the checklist
and readiness, which recompute server-side).

```
Edit service   → useUpdateServiceRequirementMutation → PATCH /services/{id}
                 (status, priority, timing, workstreamId, owner, provider, scope, description)
Answer item    → useResolveMissingFieldMutation       → resolve a MissingField
                 useResolvePlanningIssueMutation       → POST /planning-issues/{id}/resolve
                   (issue path generates + applies a PlanPatch — audited)
Approve        → useApprovePlanMutation                → POST /plans/{id}/approve
                       │ onSuccess (any of the above)
                       ▼
        invalidate dashboard-snapshot query → all views re-derive
        (Plan Checklist + readiness recompute from current state)
```

**Approved-plan lock.** When `status === PLANNING_APPROVED`, the UI returns to read-only
(Edit and answer controls hidden/disabled), mirroring the backend, which already rejects
mutations on approved plans.

## Components

### Frontend

1. **`ServiceEditForm`** (presentational) — controlled form for one service. Editable
   fields: `status`, `priority`, `timing`, `workstreamId`, owner role, provider details,
   and (if low-cost) `description` / scope. Props in, `onSave(fields)` / `onCancel` out.
   Client-side validation: enum membership, required fields. Built from `@eventorch/ui` +
   shadcn primitives (no bespoke inputs). Testable in isolation.

2. **Read/Edit toggle wrapper** — wraps the existing service-inspector content. Read mode
   shows today's summary plus an `[Edit]` button; edit mode mounts `ServiceEditForm` with
   Save/Cancel. Mounted in **both** the Services-tab `Sheet` (`services-dashboard.tsx`) and
   the graph node inspector (`planning-graph.tsx`). One component, two mounts.

3. **`OpenItemsPanel`** + **`OpenItem`** row — lists OPEN `MissingField` and `PlanningIssue`
   items, each with the answer control appropriate to its type (value / free-text / confirm)
   and Resolve / Dismiss actions. Closing an item updates readiness and the checklist on the
   next snapshot refetch.

4. **Approve control** — on the Plan Dashboard checklist. Enabled only when the snapshot's
   `canApprove` is true; on click calls the approve mutation; surfaces a server rejection
   (409) inline.

### Backend

5. **`PlanReadinessEvaluator`** (new, pure) — computes the definition-of-done items +
   `canApprove` from plan state. This logic currently lives inside
   `PlanningDashboardSnapshotService.buildDefinitionOfDone`; lift it into a shared unit so
   both the snapshot build **and** the approve endpoint use one definition of "ready".

6. **`approvePlan` gate** — call `PlanReadinessEvaluator`; reject with **409 Conflict** if
   any non-`PLANNER_APPROVED` checklist item is incomplete. (Today approve is an
   unconditional state flip from `PLANNING_READY` → `PLANNING_APPROVED`.)

## Hooks / data layer

- **Existing, to wire:** `usePlanningDashboardSnapshotByEvent` (query),
  `useUpdateServiceRequirementMutation`, `useUpdateServiceTimingMutation`,
  `useApprovePlanMutation`.
- **New:** `useResolvePlanningIssueMutation` (POST `/events/{eventId}/planning-issues/{id}/resolve`,
  plus dismiss); `useResolveMissingFieldMutation` (see open question below).
- All mutations invalidate the dashboard-snapshot query (and, where cheap, the narrower
  services/risks/readiness queries) on success.

## Error handling & edge cases

- **Validation** client-side before save (enum membership, required). Invalid → inline
  field errors, no request sent.
- **No optimistic updates** — show a saving state; on failure keep edit-mode open with an
  inline message and leave the form values intact.
- **Server error mapping:** 409 on approve → "Plan not ready: N item(s) incomplete";
  mutation on an approved plan → "Plan is approved and locked."
- **Concurrency:** last-write-wins (single-planner assumption for this slice).
- **Approved lock:** edit/answer affordances hidden when `PLANNING_APPROVED`.

## Open question for the implementation plan

The frontend inventory shows `PATCH /plans/{planId}/fields` updates an extracted field
value. It is **not yet confirmed** whether that also flips the corresponding `MissingField`
to `RESOLVED` (with `resolvedValue`), or whether a small dedicated missing-field-resolution
endpoint is needed. The plan's first backend step must verify this and add the minimal
endpoint only if absent. `PlanningIssue` resolution already has working endpoints.

## Testing

- **Frontend unit (vitest):**
  - `ServiceEditForm` — renders editable fields, enforces validation, emits `onSave` with
    the changed fields.
  - `OpenItemsPanel` — renders each item type with the right control; Resolve/Dismiss invoke
    the mutation callbacks.
  - Approve control — enabled/disabled strictly from `canApprove`; shows the 409 message.
  - Mutation hooks — success invalidates the correct queries.
- **Backend (gradle):**
  - `PlanReadinessEvaluator` — pure-logic tests over representative plan states
    (all-complete → `canApprove` true; each incomplete condition → false).
  - `approvePlan` — rejects (409) when incomplete, succeeds + locks when complete.
  - Existing snapshot/catalog tests stay green (the evaluator extraction is behaviour-preserving).

## Unit boundaries (isolation & clarity)

- `ServiceEditForm` — presentational; props in / `onSave` out; no data fetching.
- `OpenItemsPanel` / `OpenItem` — presentational + mutation callbacks.
- Mutation hooks — the only place that knows about endpoints + invalidation.
- `PlanReadinessEvaluator` — pure backend function; the single source of truth for
  "can this plan be approved", consumed by both the snapshot build and the approve gate.

## Build sequence (high level — detailed plan to follow)

1. Backend: extract `PlanReadinessEvaluator` (behaviour-preserving); add tests.
2. Backend: enforce the gate in `approvePlan` (409 when not ready); add tests.
3. Backend: verify the missing-field resolution path; add a minimal endpoint only if absent.
4. Frontend: `ServiceEditForm` + read/edit toggle wrapper; wire into the Services sheet.
5. Frontend: reuse the wrapper in the graph node inspector.
6. Frontend: `OpenItemsPanel` + resolve hooks (issues + missing fields).
7. Frontend: wire the gated Approve control + approved-plan read-only lock.
8. Verify: vitest (app + ui), typecheck, lint; `./gradlew test`.
