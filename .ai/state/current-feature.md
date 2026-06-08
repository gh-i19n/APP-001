# Current Feature Context

**Feature Name**: Planning Phase — PRD Implementation
**Status**: In Progress — Epic 4
**PRD**: `docs/architecture/planning-phase-prd.md`

## Session Rule Update — 2026-06-07

- Added an explicit `CLAUDE.md` rule forbidding arbitrary Tailwind values such
  as `text-[10px]` and `text-[10rem]`.
- Frontend styling must use established token-backed utilities such as
  `text-xs` and `text-sm`, unless the user explicitly states otherwise.
- The user granted standing permission to immediately correct this violation in
  any file inspected or edited during future work.

## Last Completed — US-031 Convert to Service Requirement ✅

- Added a tenant-safe, transactional conversion endpoint for resolved planning
  issues and missing fields.
- Conversion can append a structured requirement to an existing service or
  create a new `NEEDS_REVIEW` service with the requirement attached.
- Added Flyway V56 and a unique audit record containing source item, answer,
  conversion mode, target service, actor, and timestamp.
- Added the conversion dialog to the Open Items ellipsis menu with the resolved
  answer prefilled as editable requirement text.
- Conversion refreshes planning issues, services, snapshots, and readiness.
- Backend production compilation, Flyway validation, schema verification, and
  the frontend production build pass.
- Focused backend test execution remains blocked by existing stale tests that
  import the removed `PlanningBrief` and `PlanningBriefRepository` types.

## Last Completed — US-037 Track Overdue Items ✅

- V59 migration: `due_date DATE` column on `planning_issue` (nullable).
- `PlanningIssue.java`: `LocalDate dueDate` field.
- `PlanningIssueResponse`: `dueDate` + `overdue` (computed: due date past + status is OPEN/REOPENED/ESCALATED).
- `SetPlanningIssueDueDateRequest` DTO; `PlanningIssueDueDateService`; `PATCH /{issueId}/due-date` endpoint.
- Frontend: `dueDate`/`overdue` on `PlanningIssue` type; `setPlanningIssueDueDate()` service; `useSetPlanningIssueDueDateMutation` hook.
- `OpenItemBase` gains `dueDate`/`overdue`; `ResolutionEngineProps` gains `onSetDueDate`.
- `resolution-item-card.tsx`: "Set due date" ellipsis item; `due-date` inline mode with `<input type="date">` + Clear + Cancel; overdue badge (red) and due-date muted text in idle card.
- `plan-open-items-rail.tsx`: issues mapped with `dueDate`/`overdue`; overdue items sorted to top; `onSetDueDate` wired to mutation.
- Backend compileJava clean; TypeScript clean; production build passes.

## Last Completed — US-034 Convert to Risk ✅

- V58 migration: service_requirement_id nullable, conversion_mode nullable,
  risk_item_id UUID FK → risk_items, target_type CHECK adds RISK, cross-field ref check.
- `OpenItemServiceConversion.java`: serviceRequirementId nullable, riskItemId field, RISK in TargetType.
- `ConvertOpenItemToRiskRequest` DTO: riskDescription, likelihood, impact, mitigation, linkedServiceIds.
- `OpenItemServiceConversionResponse.fromRisk()` factory added; riskItemId + riskDescription fields.
- `OpenItemRiskConversionService`: tenant check, duplicate guard, resolved-source guard,
  creates RiskItem (planId, risk, likelihood/impact as Priority, optional mitigation,
  optional linkedServiceIdsJson, phase=PLANNING), writes audit with targetType=RISK.
- `CorporateEventPlanController`: OpenItemRiskConversionService injected; POST convert-to-risk endpoint.
- `OpenItemRiskConversionServiceTest`: 8 tests (create, description override, missing-field source,
  optional mitigation/linkedServices, default priority, unresolved guard, duplicate guard, auth guard).
- Frontend: ConvertOpenItemToRiskInput type; convertOpenItemToRisk() service;
  useConvertOpenItemToRiskMutation hook; convert-open-item-to-risk-modal.tsx (description, likelihood,
  impact, optional mitigation, optional service checkboxes via ScrollArea+Checkbox);
  resolution-engine-types: convertedRiskId/convertedRiskDescription + onConvertToRisk;
  resolution-item-card: "Convert to risk" item (Flame icon added to registry), RISK converted state;
  plan-open-items-rail: riskItem state, riskError, ConvertOpenItemToRiskModal, saving + mapping for RISK.
- Backend compileJava clean; TypeScript clean; production Next.js build passes.

## Last Completed — US-033 Convert to Constraint ✅

- V57 migration generalizes `open_item_service_conversions` with `target_type`
  (DEFAULT `SERVICE_REQUIREMENT`) and `constraint_entry_id` columns.
- `OpenItemServiceConversion` entity gains `TargetType` enum + two new mapped columns.
- `OpenItemServiceConversionResponse` gains `targetType` + `constraintEntryId`.
- `ConvertOpenItemToConstraintRequest` DTO: `targetServiceId`, `constraintDescription`,
  `constraintType`, `constraintSeverity`.
- `OpenItemConstraintConversionService`: tenant check, duplicate-conversion guard,
  resolved-source guard, plan-scoped service guard, append to `constraintsJson`, save audit.
- `CorporateEventPlanController` wires the new POST endpoint.
- `OpenItemConstraintConversionServiceTest`: 8 tests covering authorization, append,
  description override, existing JSON preservation, missing-field source, unresolved guard,
  duplicate guard, wrong-plan service guard, malformed JSON guard, missing target guard.
- Frontend: `ConvertOpenItemToConstraintInput` + updated `OpenItemServiceConversionResult`
  types; service method + `useConvertOpenItemToConstraintMutation` hook;
  `convert-open-item-to-constraint-modal.tsx` (existing-service only, type/severity selects);
  `resolution-item-card.tsx` gets "Convert to constraint" menu item, `convertedTargetType`
  display, separate `convertedConstraintServiceName` label;
  `plan-open-items-rail.tsx` wired with modal, mutation, error, and `constraintItem` state.
- Backend compiles cleanly; TypeScript clean; production Next.js build passes.
- Focused backend tests blocked by pre-existing stale imports (unchanged from prior state).

## Outcome

- Form controls now use the token-backed `bg-eo-card` surface and
  `border-rule-2` boundary.
- Conversion failures now render in the shared destructive `Alert` with
  `bg-danger-50`, `border-danger-100`, and readable semantic danger text.
- The conversion rail now extracts Spring API validation messages with
  `getApiErrorMessage` instead of exposing Axios status text. When the backend
  provides no reason, planners receive an actionable check-and-retry message.
- Added an info mini-banner explaining that conversion closes the open item and
  future requirement edits/removal happen in the service editor.
- Added a tenant-scoped conversion-status query. Converted items now remain
  visibly closed after refresh, show `Added to <service>`, and no longer offer
  the conversion action.

## Last Completed — US-047 Archive/remove workstream ✅

- V62 migration: `archived BOOLEAN NOT NULL DEFAULT FALSE` on `workstreams`.
- `Workstream.java` — `boolean archived` field.
- `WorkstreamRepository` — renamed query to `findByPlanIdAndArchivedFalseOrderByPriorityAscNameAsc`; all callers updated (GenerationService + SnapshotService).
- `CorporatePlanGenerationService.archiveWorkstream()` — ownership guard, sets `archived=true`.
- `DELETE /api/v1/planning/plans/{planId}/workstreams/{workstreamId}` in controller.
- Frontend: `removeWorkstream()` service; `useRemoveWorkstreamMutation` hook.
- `EditWorkstreamDialog` — added `onRemove`/`removing` props; destructive "Remove workstream" button in footer left slot.
- `services-dashboard.tsx` — passes `onRemove` + `removing`; resets filter to `'all'` on success.
- US-048 marked ⏸ deferred — priority-based ordering already in place; drag-reorder is coordination-phase polish.
- Backend compileJava clean; TypeScript clean.

## Last Completed — US-046 Edit a workstream ✅

- `CorporatePlanGenerationService.updateWorkstream()` — @Transactional, validates planId ownership, strips/nulls empty strings.
- `PATCH /api/v1/planning/plans/{planId}/workstreams/{workstreamId}` + `UpdateWorkstreamRequest` record in controller.
- Frontend: `updateWorkstream()` service method; `useUpdateWorkstreamMutation(eventId, planId)` hook.
- NEW: `edit-workstream-dialog.tsx` — reusable presentational dialog (Dialog/Input/Textarea/Button from @eventorch/ui), accepts `initialValues`, `onSave`, `saving`.
- `services-dashboard.tsx`: pencil icon button appears on active workstream tab (hidden when plan approved); opens dialog with snapshot `PlanningWorkstreamNode` data; invalidates snapshot + workstreams queries on save.
- Backend compileJava clean; TypeScript clean.

**Next**: US-033 Convert to constraint. US-032 remains deferred to coordination.

## Last Completed

### US-001 — Create an event ✅

Added 6 new columns to `events` table (V29 migration):
- `corporate_client` (VARCHAR 255)
- `lead_planner_name` (VARCHAR 255)
- `planning_team_json` (TEXT)
- `planning_deadline` (DATE)
- `planning_currency` (VARCHAR 3)

Updated: Event.java, CreateEventRequest/UpdateEventRequest, EventResponse, CreateEventCommand/UpdateEventCommand, EventService.create/update, EventController.create/update.

Frontend: schemas.ts (zod), form-schemas.ts (4 new form fields), orchestration.ts (types), create-event-form.tsx (defaultValues + submitForm), event-list.tsx (uncommented manual create button).

## Approach

- One epic at a time, sequential delivery.
- Each epic must reach ✅ Done for all its stories before moving to the next.
- Stories with 🟡 Foundation or 🟠 Minimal status should be completed within their epic.
- Stories with ⏸ Deferred status are explicitly coordination-phase and skip for now.

## Notes

- Previous feature (Planning Issue Resolution Engine) is complete.
- The 175-story PRD was supplied by the user and replaces any prior informal planning-phase scope.
- Epic summary: 29 done, 44 foundation, 19 minimal, 71 not started, 6 deferred.
## Active work: US-025 client review recipient selector

- Replace the feature-local client combobox with the existing
  `@eventorch/ui/lib/inputs/multi-select`.
- Keep the shared UI component unchanged and adapt event contacts in the
  feature composition.

## Outcome

- Removed `ClientContactCombobox` from `big-idea-section.tsx`.
- The review recipient selector now uses the existing shared `MultiSelect`
  inside a local React Hook Form provider.
- Shared `ComboBox` and `MultiSelect` source files were not modified.
- Targeted TypeScript and ESLint checks pass.

## Active work: US-025 review email configuration

- Fail before creating review tokens when SMTP credentials are missing.
- Return a clear service-unavailable response for configuration or provider
  authentication failures.
- Document the local mail configuration expected by the server.

## Outcome

- Review email configuration is validated before review tokens are persisted.
- Missing credentials and rejected credentials return explicit HTTP 503 errors.
- Added `server/config/application-local.example.yaml` for local Gmail setup.
- Corrected the review service to use the required Jackson 3 namespace.
- Backend production compilation passes.
- Focused test execution remains blocked by existing stale tests that import the
  removed `PlanningBrief` and `PlanningBriefRepository` types.
- Corrected the local SMTP override from top-level `mail` to `spring.mail`.
- Removed hardcoded SMTP credentials from tracked `application.yaml`; local
  credentials remain in the ignored `server/config/application-local.yaml`.
- Replaced the public review page's duplicate simplified blueprint renderer
  with the exact `BigIdeaBlueprintCard` used by the planning dashboard.
- Public review links now include the same accordions, audience transformation,
  experience principles, application guide, visual direction, and AI metadata.
- Client typecheck, targeted ESLint, and the production Next.js build pass.
- Approved Big Idea blueprints now disable full and per-section regeneration
  in every dashboard view.
- Backend regeneration methods also reject approved blueprints, preventing
  direct API calls from bypassing the UI rule.
- Public review pages now expose PDF and DOCX downloads through a secure,
  token-scoped export endpoint backed by the existing document renderers.
- Expired review links cannot export documents, unsupported formats are
  rejected, and CORS exposes `Content-Disposition` for generated filenames.
- Backend compilation, frontend typecheck/ESLint, and production Next.js build
  pass for the download flow.

## Active work: Planning issue escalation

- Escalate any open item (planning issue or missing field) to a client contact
  via email. Client receives a tokenised link; answers are submitted on a public
  page and auto-applied to the plan.

## Outcome ✅

- Migrations V49–V53: `planning_issue_escalations` table + ESCALATED status for
  issues and missing fields.
- `PlanningIssueEscalation` entity; `PlanningIssueEscalationRepository`.
- `PlanningIssueEscalationService` — escalate issue/missing-field, submit
  answer, get public data, get latest escalation status.
- `PlanningIssueEscalationEmailService` — HTML email with 30-day tokenised link.
- `PlanningIssueEscalationPublicController` at `/api/v1/public/escalations/**`
  (covered by existing permitAll).
- `PlanningIssueController` — `POST /{issueId}/escalate`,
  `GET /{issueId}/escalation-status`.
- `CorporateEventPlanController` — `POST /{planId}/missing-fields/{fieldId}/escalate`.
- Frontend: service methods, hooks (`useEscalatePlanningIssueMutation`,
  `useEscalateMissingFieldMutation`, `useIssueEscalationStatus`), query keys.
- `ResolutionItemCard` — escalate mode with client contact selector, resend.
- `PlanOpenItemsRail` — wired to both escalation mutations.
- `app/review/planning-issue/[token]/page.tsx` — public answer page with
  schema-driven field, expired/answered/done states.
- Fixed: `isResolvedItem` now excludes `ESCALATED` so escalated items render
  the "Awaiting client response" card instead of the resolved strikethrough.
- Frontend typecheck: clean.

## Active work: Event type catalog hierarchy

## Outcome ✅

- Replaced separate flat workstream/service catalog APIs with nested
  `WorkstreamDefinition` and `ServiceDefinition` records.
- Added explicit `ServiceCondition` metadata for the six conditional corporate
  services.
- `workstreams()` now returns the full browsable catalog; `resolvedWorkstreams()`
  filters conditional services against brief normalization for plan generation.
- Migrated plan generation, service catalog browsing/addition, dashboard
  snapshots, registry tests, and generation tests off the old flat APIs.
- Focused catalog/generation suite passes (42 tests), backend production
  compilation passes, and the frontend production build passes.
- The full backend test task remains blocked by existing stale tests importing
  the removed `PlanningBrief` and `PlanningBriefRepository` types.
