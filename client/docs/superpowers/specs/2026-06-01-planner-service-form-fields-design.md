# Planner Service Edit Form — Field Relevance Design

**Date:** 2026-06-01
**Status:** Approved (pending spec review)
**Surface:** `client/apps/eventorch-app/src/modules/events/_views/planning/service-edit-form.tsx`
(rendered in the Services-tab sheet and the planning graph node inspector)

## Problem

The service edit form currently exposes every field on a service — including values a
deterministic catalog already produced (name, category, description, risk-if-missing,
workstream) and coordination-phase concerns (provider, responsible team) and manually-typed
schedule dates that the catalog-driven CPM engine already derives. This overwhelms the planner
with fields that are not theirs to decide and invites edits that conflict with computed data.

The planner already sees full service context in the **read-only detail view** (the sheet body
and the graph inspector render Code/Name/Status/Owner/Provider/Workstream/etc. when not editing).
So the edit form does not need to repeat that context — it should contain only the fields a
planner actually changes.

## Goal

Reduce the edit form to the planner's genuine decisions, hiding everything else. Hidden fields
keep their stored values (they round-trip untouched on save); they are not duplicated in the form
and are not validated against user input.

## Field decisions

**Rendered (editable) sections of `buildServiceEditFormSchema`:**

1. **Decision** — `status` (Planning decision: Required / Optional / Not needed / Definition
   complete / Needs review), `priority`.
2. **Ownership** — a single `Owner` field bound to `owner.ownerName`, placeholder "Planner name".
   Marked with a TODO: this becomes a team-planner **dropdown** once the EventOrch users/team
   feature ships (it will then set a planner/stakeholder reference, not free text).
3. **Scope** — `scopeKnown`, `scopeUnknown`, `scopeExcluded`, `scopeOpenQuestions`.
4. **Work to Define** — `requirementsText`, `deliverablesText`.
5. **Timing** — `timing` (bucket) only.
6. **Dependencies** — add-upstream-dependency block, unchanged.

**Removed from the form** (remain in the read-only detail view; values pass through unchanged):

- `serviceName` (already the sheet/inspector title)
- `category`
- `description`
- `riskIfMissing`
- `workstreamId` (catalog assigns workstreams deterministically)
- `providerName`
- `responsibleTeam`
- `ownerRole` (folded away; Owner now identifies the planner)
- `planningStartDate`, `requiredByDate`, `executionStart`, `executionEnd`
  (the CPM engine owns the schedule; dates surface in the Gantt/graph, not the planner form)

## Architecture / implementation approach

- **Only `buildServiceEditFormSchema` shrinks** to the six sections above. The `ServiceEditValues`
  interface, the `serviceEditSchema` zod object, and the `toServiceEditFormValues` /
  `toServiceEditValues` round-trip helpers keep all their existing fields. Because removed fields
  are still seeded from the existing service in `toServiceEditFormValues` and reconstructed in
  `toServiceEditValues`, a field that is no longer rendered simply round-trips its original value —
  no data loss, no patch of stale values to a different value.
- **Relax validation** on `serviceName` and `category` in `serviceEditSchema` (drop the `.min(1)`
  "required" checks) since they are no longer user-entered — their seeded values would satisfy the
  check anyway, but the validation message is now unreachable/misleading, so remove it.
- **`workstreams` prop** becomes unused by the schema. Keep it in `ServiceEditFormProps` for now
  (both call sites still pass it, and workstream assignment may return), but stop rendering the
  workstream select. Add a short comment marking it as currently-unused. (Deferred cleanup; not a
  goal of this slice.)
- **`services` prop / dependency section** stays as-is.

## Testing

- `service-edit-form.test.tsx` currently asserts the full (old) field list and order returned by
  `buildServiceEditFormSchema` (`status, priority, workstreamId, serviceName, category, ...`).
  Update this assertion **first** (failing-test-first) to the new lean field set/order:
  `status, priority, ownerName, scopeKnown, scopeUnknown, scopeExcluded, scopeOpenQuestions,
  requirementsText, deliverablesText, timing, dependencyServiceId, dependencyType,
  dependencyCriticality, dependencyReason` (exact order to match the schema as written).
- Keep/repoint the existing behavioral tests: "explains the selected planning decision" (status
  help text — still present), save emits changed Owner (now via the single `ownerName` field),
  cancel without saving, disables save while saving, dependency draft emission. Remove or adjust
  any test that drove a now-removed field (e.g. workstream/category specifics).
- Add a round-trip assertion: a value on a removed field (e.g. `category`, `workstreamId`) present
  in the seeded `ServiceEditValues` is preserved unchanged through `toServiceEditValues(
  toServiceEditFormValues(values))`.

## Verification

- `pnpm --filter eventorch test service-edit-form` (updated suite green)
- `pnpm --filter eventorch typecheck` (both call sites `services-dashboard.tsx` and
  `planning-graph.tsx` still satisfy the unchanged `ServiceEditForm` API)
- `pnpm --filter eventorch lint` (only the pre-existing `query-provider.tsx` warnings)

## Out of scope

- The team/users feature and the Owner → planner-dropdown swap (separate slice; tracked by the
  TODO on the Owner field).
- Removing the `workstreams` prop and its call-site plumbing (deferred cleanup).
- Any change to the read-only detail view (it already shows the hidden context).
