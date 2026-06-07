# Current Feature Context

**Feature Name**: Planning Phase — PRD Implementation
**Status**: In Progress — Epic 1 started
**PRD**: `docs/architecture/planning-phase-prd.md`

## Current Task

Implement US-001: Create an event. Completed 2026-06-06.

**Next**: US-002 through US-007 within Epic 1.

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
