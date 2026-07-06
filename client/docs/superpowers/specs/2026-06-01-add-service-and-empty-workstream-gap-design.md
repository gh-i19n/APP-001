# Add Service to a Workstream + Empty-Workstream Gap — Design

**Date:** 2026-06-01
**Status:** Approved (design decisions confirmed)

## Problem

The catalog declares 11 standard workstreams but the baseline seeds services for only 7 of
them. Stakeholder Governance and Budget & Financial Control are _always_ empty; Programme &
Content and Travel/Accommodation/Transport are empty unless a conditional rule fires. A planner
has no way to populate an empty lane (the Workstream field was hidden from the edit form, and no
create-service flow exists).

## Goal

1. **Surface** empty workstreams as visible, trackable planning gaps.
2. **Let a planner add a service** to a workstream to resolve the gap.

## Decisions (confirmed)

- Create form fields: **Service name (required) + Workstream + Priority**. Status defaults to
  `NEEDS_REVIEW`; category/timing/phase default. Planner refines the rest via the edit form.
- "Add service" button appears **only via the empty-lane CTA** in the Open Items panel.
- The empty-workstream gap is **informational, not approval-blocking** (the always-empty catalog
  lanes would otherwise deadlock the readiness gate).

## Backend — `POST /api/v1/planning/plans/{planId}/services`

- **DTO** `CreateServiceRequirementRequest { @NotBlank String serviceName; String workstreamId;
Priority priority; }`
- **Service** `CorporatePlanGenerationService.createServiceRequirement(UUID planId, request)`:
  - Verify the plan exists (`planRepository.findById` → `IllegalArgumentException` if missing,
    mapped to 404 by the existing handler).
  - Build a `ServiceRequirement`: random id; `planId`; `serviceName`; `serviceCode` = slug of the
    name; `category` = `"General"` (column is NOT NULL); `status = NEEDS_REVIEW`;
    `priority = request.priority() != null ? … : MEDIUM`; `requiredPhase = PLANNING`;
    `timing = PRE_EVENT`; `workstreamId = request.workstreamId()`; timestamps. Mark planner-sourced
    (`sourceJson` with a `{ "origin": "planner" }`-style marker, mirroring how generation serializes
    source).
  - `serviceRequirementRepository.save(...)`, return it.
- **Controller** `@PostMapping("/{planId}/services")` → `ApiResponse.success(created)`.
- **Test** `CreateServiceRequirementTest` (mirrors `ApprovePlanGateTest` seeding): seed a plan +
  workstream, create a service in that workstream, assert it persists with `NEEDS_REVIEW`, the given
  priority, and the workstreamId; and that it then appears in
  `serviceRequirementRepository.findByPlanId…`.

## Frontend

- **Service client** `createServiceRequirement(planId, { serviceName, workstreamId, priority })` →
  `POST …/plans/{planId}/services`.
- **Hook** `useCreateServiceRequirementMutation(planId, eventId)` → invalidates
  `dashboardSnapshotByEvent`, `dashboardSnapshotByPlan`, `services` (mirrors the update hook).
- **Empty-workstream derivation** (in the plan-dashboard `OpenItems` child): from the snapshot,
  a workstream is "empty" when no service has `workstreamId === workstream.code` (ignoring
  `NOT_APPLICABLE`). Map each to a new `OpenItem`.
- **`OpenItemsPanel`** — add an item `kind: 'empty-workstream'` carrying `workstreamId` + label
  ("Workstream 'X' has no scoped services"). It renders an **Add service** button (no answer input)
  that calls a new `onAddService({ workstreamId })` callback.
- **Create form** — a small `AddServiceForm` (or a sheet/dialog) with Name + Workstream
  (preselected to the gap's workstream, but changeable) + Priority, built on shared `@eventorch/ui`
  primitives. On submit → `useCreateServiceRequirementMutation` → close on success.
- **Wiring** — `OpenItems` opens the create form (local state holding the target workstreamId) when
  `onAddService` fires; on success the snapshot invalidates and the gap disappears.

## Testing

- Backend: `CreateServiceRequirementTest` (above).
- Frontend: `OpenItemsPanel` renders an empty-workstream item with an "Add service" button that
  fires `onAddService` with the workstreamId; `AddServiceForm` emits `{ serviceName, workstreamId,
priority }` on submit and disables submit while saving.

## Out of scope

- Catalog fix (seeding the always-empty lanes) — separate option not chosen.
- A general (non-gap) "Add service" entry point — only the empty-lane CTA for now.
- Making the gap approval-blocking.
