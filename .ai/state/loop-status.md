# Current Loop Status

**Current Loop**: Concept lifecycle commercial closure
**Feature**: Submission readiness, immutable baseline, reopen semantics, security, versioned review, IA/docs
**Status**: Complete
**Started**: 2026-07-22

- [x] Canonical pre-submission readiness at backend and client-approval UI
- [x] Complete immutable Concept snapshot rendered in planner/client views
- [x] Baseline edit guards + current-lock downstream generation gate
- [x] Reopen COMPLETE Concept to IN_PROGRESS without deleting downstream work
- [x] Approval/review path scoping, server-owned actor identity, stage permissions
- [x] Snapshot-bound internal review and legacy Big Idea review
- [x] Role-aware assigned-reviewer membership coverage
- [x] Canonical four-section Concept IA; Understanding merged into Brief
- [x] Shared Budget canonical documentation/ADR amendment
- [x] Full verification: backend 288/288, frontend 77/77, both typechecks,
      zero-warning app lint, optimized production build, git diff check

**Verification Notes:**
- Chrome DevTools visual verification remains unavailable because the
  connector is not installed in this environment.
- Existing unrelated working-tree changes (portfolio collaboration/catalog
  work, documentation import, local Claude settings) were preserved.

---

**Current Loop**: 5C lifecycle restructure — Wave 4 (Control v1)
**Feature**: Exceptions engine, Control Centre, generalized approvals surface, Overview attention block
**Status**: Complete
**Started**: 2026-07-10

- [x] Detour: PlanReadinessEvaluator route helpers → canonical 5C routes
      (was emitting legacy /plan/* paths that only worked via redirects)
- [x] `ControlExceptionEvaluator` (application/extraction, stateless):
      overdue/blocked tasks + ad-hoc work items, AT_RISK services, stalled/
      expired approvals, budget overcommitment (variance delegated to
      FinancialControlService totals; >5% of allocation → CRITICAL)
- [x] `ControlCentreService` + `GET /api/v1/events/{id}/control/centre`
      (reuses the PlanningDashboardSnapshotPort aggregate load + new
      WorkItemPort AD_HOC finder)
- [x] `ControlCentreView` at /control/centre (stat tiles, exception rows
      linking to resolution surfaces, on-baseline empty state)
- [x] `ApprovalsView` at /control/approvals on the existing Approval
      backend + hooks (`useApprovals`, `useWithdrawApprovalMutation`;
      send/withdraw actions)
- [x] `OverviewAttentionBlock` on Overview (silent at zero exceptions;
      counts + top 3 + Control Centre link)
- [x] Sidebar Control sections: Control Centre · Risks · Approvals;
      /control redirects to /control/centre
- [x] Verify: `ControlExceptionEvaluatorTest` 5/5; backend compiles;
      frontend typecheck/ESLint/Prettier; nav tests 11/11; full vitest
      64 passed + 8 documented pre-existing; production build; live API
      run with seeded exceptions (3 exceptions sorted critical-first,
      withdraw cleared the approval exception, COLLABORATOR can read)

**Verification Notes:**
- Restart any long-running backend to serve `/control/centre`.
- Control stage gate remains a manual gate (`evaluated=false`) — wiring an
  execution-readiness evaluator into StageReadinessService is a known
  follow-up, along with an approval-creation dialog and catalog-offset
  service overdue detection.

---

**Current Loop**: 5C lifecycle restructure — Wave 3.5 (collaboration foundation)
**Feature**: Unified stage-aware WorkItem, notification engine, optimistic locking
**Status**: Complete
**Started**: 2026-07-10

- [x] V92: optimistic-lock `version` columns on the seven collaborative
      aggregates + stage-aware work items with backfill (applied, DB-verified)
- [x] `@Version` on WorkItem, ServiceRequirement, Workstream, RiskItem,
      BudgetLine, EventBudget, ServiceTask; OptimisticLockingFailureException
      → HTTP 409 with refresh-and-retry copy in GlobalExceptionHandler
- [x] Ad-hoc (planner-authored) work items: create/update endpoints with
      stage/priority/assignee/due-date, synced projections refuse direct
      edits, `expectedVersion` conflict check
- [x] My Work: Add-work-item dialog, ad-hoc detail with complete/reopen,
      stage on cards; listMyWork merges assigned + reported ad-hoc items so
      unassigned items stay visible (gap found and fixed during verification)
- [x] Notification engine: assignment, completion, comment (assignee +
      reporter, never author), stage-gate transitions (lead planner);
      NotificationBell in the shell header with unread badge, per-item and
      mark-all-read
- [x] Close the frontend optimistic-lock loop: PlanningServiceNode carries
      `version`; ServiceEditDialog and planning-graph inspector send
      `expectedVersion` and surface the 409 conflict message
- [x] Verify: backend compile + EventCollaborationWorkItemTest 5/5, V92
      applied, frontend typecheck/ESLint/Prettier, full vitest (only the 8
      documented pre-existing failures), production build, git diff --check

**Verification Notes:**
- Live end-to-end API verification (2026-07-10, fresh backend on 8081, two
  users): assignment → bell, comment → reporter, completion → reporter,
  stage start → creator, mark-read/read-all, 409 on stale expectedVersion,
  garbage stage normalized, unassigned item visible to reporter, notification
  reads are recipient-scoped. All passed.
- ✅ RESOLVED (2026-07-10, user-approved): assignees may now update their
  own work items regardless of EDIT_PLAN. New
  `EventPermissions.canUpdateWorkItem(eventIdOrSlug, workItemId)` —
  EDIT_PLAN passes as before; otherwise the caller needs READ on the event
  AND must be the item's assignee. PATCH /collaboration/work-items/{id}
  now uses it. Creation still requires EDIT_PLAN. Live-verified: a
  COLLABORATOR assignee reopens/completes their own item (200), gets 403
  on someone else's item and on create. `EventPermissionsWorkItemTest`
  (3 tests) covers the matrix.
- ✅ RESOLVED (2026-07-10): unreadable request bodies (incl. invalid enum
  values) now return 400 via a new HttpMessageNotReadableException handler
  that names the bad value and the accepted enum constants; malformed JSON
  gets a generic 400. Collaboration not-found lookups (notification, work
  item) now throw NoSuchElementException → 404 instead of
  IllegalArgumentException → 400. All three live-verified on 8081.
- ✅ ADDED (2026-07-10, user-reported gap): workstream-lead assignment now
  notifies the new lead and records activity. `updateWorkstream` in
  `CorporatePlanGenerationService` detects a lead change and calls the
  collaboration service: `WORKSTREAM_LEAD_ASSIGNED` activity entry +
  "Workstream assigned to you" notification (skipped for roster-only
  members with no user account; no duplicate on idempotent re-save).
  Live-verified on 8081 with a seeded plan/workstream.
- Test fixtures left in local DB: org "Verify Events Co", users
  verify.planner.a/b@test.local (password VerifyPass123!), event
  notification-verify-summit-2027.
- Restart any long-running backend instance to serve the new endpoints.
- User-authored shell experiments left in the worktree and flagged, not
  reverted: StageStepper commented out in design-shell.tsx (4 ESLint
  unused-import warnings), sidebar `variant="floating"` + wordmark
  `text-white`/`text-ink` class conflict in event-sidebar.tsx, SIDEBAR_WIDTH
  16rem→20rem in packages/ui sidebar.tsx.
- Chrome DevTools browser verification unavailable (connector not installed).

---

**Current Loop**: 5C lifecycle restructure — Wave 3 (Concept and Coordination)
**Feature**: Home-stage view relocation, single service surface, Overview readiness card, terminology sweep, old-shell quarantine
**Status**: Complete
**Started**: 2026-07-10

- [x] Relocate stage-owned views into stage directories with canonical names:
      BriefView (concept), ServicesView / VendorsView / BudgetView
      (coordination), RisksView (control), DocumentsView (shared)
- [x] Single service surface: rows and deep links (?service=) open
      `/events/:id/services/:serviceId` directly; the parallel ServiceModal
      detail/edit surface removed; editing moved into the workspace via a new
      `ServiceEditDialog` and a WorkspaceShell `actions` slot
- [x] Overview gate-readiness card (`OverviewLifecycleCard`) projecting the
      derived current stage, Concept Approval status, and the canonical
      Coordination Readiness evaluation (no parallel formulas)
- [x] Brief facets verified merged as Brief Understanding document sections;
      planner-facing terminology swept: "Understanding of the Brief"/UoB →
      "Brief Understanding", "Planning & Orchestration" → "Planning",
      Files → Documents copy, Overview cards renamed Concept/Coordination
- [x] Quarantined the old shell closure: WorkspaceView, CapabilityView,
      ToolCard, use-tools, tool-routes, capability-slug, ToolsService (+DI
      deregistration), types/tools
- [x] Verify: both typechecks, lint, full vitest (8 documented pre-existing
      failures only), production build, prod-server page smoke test

**Verification Notes:**
- `pnpm --filter eventorch typecheck` and `--filter @eventorch/ui typecheck` pass.
- Production build compiles all canonical routes; `next start` smoke test:
  every canonical page serves and legacy `/workspace` stubs still redirect.
- Chrome DevTools browser verification remains unavailable in this
  environment — connector not installed.

---

**Current Loop**: 5C lifecycle restructure — Wave 2 (new app shell)
**Feature**: Sidebar lifecycle groups, header stage stepper, 5C routes, legacy redirects, rail removal
**Status**: Complete
**Started**: 2026-07-09

- [x] Add `EventStage`/`StageStatus`/`EventStageStates` frontend types and
      thread `stageStates` through blueprint mapper, service, and shell data
- [x] Add stage endpoint service methods + hooks (start/ready/complete,
      readiness query) with query invalidation
- [x] Rewrite `event-navigation.ts` around the 5C IA (workspace, lifecycle,
      shared groups; ≤6 sections per stage; canonical labels)
- [x] Add reusable `StageStepper` to `@eventorch/ui`
- [x] Rebuild `DesignShell` on the `@eventorch/ui` sidebar primitives with a
      new `EventSidebar`; both persistent rails removed from the shell
- [x] 5C route skeleton: concept/{brief,big-idea,open-questions,approval},
      coordination/{master-plan(+fullscreen),services,vendors,budget,readiness},
      control/risks, culmination/run-of-show, documents
- [x] Reusable `StageGateView` (Concept Approval + Coordination Readiness)
      reading the Wave 1 stage readiness endpoint and gate transitions
- [x] Compatibility redirects from every former route (plan/*, delivery/*,
      budget, files, coordination, planning/*, workspace tools)
- [x] Quarantine superseded views/rails to `depricated/`
- [x] Verify: typechecks, lint, focused tests (12), full suite (8 pre-existing
      failures only), production build, live redirect smoke test

**Verification Notes:**
- `pnpm --filter @eventorch/ui typecheck` and `--filter eventorch typecheck` pass.
- Production build compiles with the full 5C route tree.
- `next start` smoke test confirmed every legacy route resolves to its
  canonical destination per the convergence table (including
  `?view=dependencies` and preserved `serviceId` query).
- Browser (Chrome DevTools) visual verification remains unavailable in this
  environment — connector not installed.

---

**Current Loop**: 5C lifecycle restructure — Wave 1 (lifecycle backend)
**Feature**: EventStage/StageStatus model, V91 migration, stage endpoints, stage readiness
**Status**: Complete
**Started**: 2026-07-09

- [x] Add `EventStage` and `StageStatus` enums
- [x] Add `V91__event_stage_states.sql` with V64 phase-state data mapping
- [x] Add stage fields + start/ready/complete/currentStage behavior to `Event`
      with one-way legacy phase/status sync
- [x] Auto-start CONCEPT on event creation
- [x] Add stage endpoints and `stageStates` to event DTOs
- [x] Add `StageReadinessService` delegating to canonical readiness engine
- [x] Add focused `EventStageLifecycleTest` (8 tests, passing)
- [x] Unblock `compileTestJava` (fix lost imports; quarantine 9 stale tests)
- [x] Verify compile, focused test, Flyway apply, and DB data mapping

**Verification Notes:**
- `compileJava` and `compileTestJava` pass; focused stage test passes.
- V91 applied against local Postgres; columns and mapping verified by direct
  DB query (planning ACTIVE → concept+coordination IN_PROGRESS).
- 33 remaining full-suite failures are pre-existing and documented in
  known-issues (test-profile `EmailDeliveryPort` bean missing, H2 schema
  missing, 3 drifted unit tests). None touch stage/readiness code.
- The IDE-launched backend instance on port 8080 predates these classes and
  should be restarted to serve the new stage endpoints.

---

**Current Loop**: 5C lifecycle restructure — Wave 0 (source of truth)
**Feature**: Application model restructure around the 5C event lifecycle
**Status**: Complete
**Started**: 2026-07-09

- [x] Record ADR-014 (5C lifecycle is the application model) and supersede old
      ADR-013 / ADR-012 lifecycle portions
- [x] Author canonical `docs/product/event-lifecycle-workspace.md`
- [x] Quarantine former strategy to
      `depricated/docs/product/event-operating-workspace.md` via `git mv`
- [x] Update `CLAUDE.md` and `AGENTS.md` canonical-goal rule to the 5C model
- [x] Update the canonical-goal pattern in `.ai/memory/patterns.md`
- [x] Update `.ai/state/` records

**Outcome:**
- The 5C lifecycle (Concept → Coordination → Control → Culmination → Closeout)
  is now the recorded application model: domain structure, state model,
  navigation, and progress framework.
- Locked: strict 5C UI labels; full-stack sequencing (backend stage model
  first); minimal Control launch (Control Centre + Risks + Approvals).
- Next wave: lifecycle backend (`EventStage`/`StageStatus`, new migration
  mapping V64 phase states, stage-gate endpoints, generalized stage-readiness
  engine).

**Verification Notes:**
- No runtime code changed in Wave 0; documentation, ADR, and state only.
- `grep` confirmed no active (non-`depricated/`) references to the old doc
  path remain except historical state entries, which record past work and are
  intentionally unchanged.

---

**Current Loop**: Overlay background layout shift
**Feature**: Shared overlay primitives
**Status**: Complete
**Started**: 2026-07-09

- [x] Inspect shared overlay primitives before editing feature views
- [x] Identify custom body/html scroll-lock mutation in Big Idea modal
- [x] Replace shared `MultiSelect` Select misuse with non-modal Popover
- [x] Make shared Dialog and Sheet non-modal by default
- [x] Remove direct body/html/sidebar overflow mutations from Big Idea modal
- [x] Constrain Big Idea modal height while preserving viewport spacing
- [x] Run frontend typecheck and targeted lint

**Outcome:**
- Opening the client-approval recipient picker no longer routes through Radix
  Select's single-select/portal behavior.
- Dialog and sheet openings no longer apply global modal side effects by
  default.
- The custom Big Idea modal no longer mutates page scroll containers or sidebar
  overflow.
- The Big Idea modal panel now keeps padded spacing above and below while
  scrolling internally instead of overflowing below the screen.

**Verification Notes:**
- `@eventorch/ui` typecheck passed.
- Eventorch app typecheck passed.
- Targeted ESLint passed for changed overlay files.
- Static scan found no remaining direct `document.body` /
  `document.documentElement` scroll-lock writes in active app/UI source.
- `git diff --check` passed after the modal height fix.

---

**Current Loop**: Backend configuration consolidation
**Feature**: Backend YAML/property structure
**Status**: Complete
**Started**: 2026-07-09

- [x] Inspect active default, local, and production config files
- [x] Identify unresolved AI-provider placeholder causing startup failure
- [x] Move shared defaults into `application.yaml`
- [x] Reduce `application-prod.yaml` to production-only required env overrides
- [x] Keep local config optional and secret/local-override only
- [x] Make `deepseek` the default AI provider
- [x] Add DeepSeek API-key slot to ignored local config and local example
- [x] Verify compile and runtime startup

**Outcome:**
- `eventorch.plan-agent.ai.provider` now defaults to `deepseek` instead of an
  unresolved placeholder.
- `server/config/application-local.yaml` remains ignored and is the place for
  local-only secrets such as `DEEPSEEK_API_KEY` and `RESEND_API_KEY`.
- Tracked YAML files only contain environment placeholders/defaults, not
  literal API keys.

**Verification Notes:**
- Backend compile passed.
- Runtime startup on `SERVER_PORT=8081` passed.
- Runtime startup on `8080` no longer fails from config resolution; it only
  failed because another process already owned port `8080`.

---

**Current Loop**: Railway-safe HTTP email provider
**Feature**: Email delivery infrastructure
**Status**: Complete
**Started**: 2026-07-08

- [x] Inspect active SMTP/Spring Mail usage
- [x] Add shared email delivery application port
- [x] Add HTTPS Resend infrastructure adapter without new dependencies
- [x] Add no-op fallback for unsupported or unconfigured providers
- [x] Refactor review, planning issue, workspace invitation, and client portal email flows
- [x] Remove active SMTP dependency and configuration
- [x] Run backend verification and static SMTP scan
- [x] Record outcome and deployment environment requirements

**Outcome:**
- Active email flows now depend on `EmailDeliveryPort` instead of `JavaMailSender`.
- Production email delivery is configured through
  `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, and `EMAIL_FROM`.
- Resend delivery uses Java `HttpClient` and Jackson 3 over HTTPS.
- SMTP and Spring Mail have been removed from active backend source and config.

**Verification Notes:**
- Backend `compileJava --rerun-tasks` passed.
- `git diff --check` passed.
- Static scan found no active `JavaMailSender`, `MimeMessageHelper`,
  `jakarta.mail`, `spring.mail`, SMTP, or Gmail-style mail env references in
  backend source/config.
- Focused email-service test execution is still blocked by unrelated stale test
  sources during shared `compileTestJava` (`BigIdeaGenerationService`,
  `PlanningBrief`, `MissingFieldRepository`, and related removed planning
  classes).

---

**Current Loop**: Railway/Vercel CORS preflight fix
**Feature**: Backend deployment configuration
**Status**: Complete
**Started**: 2026-07-06

- [x] Inspect current CORS and security configuration
- [x] Confirm production origin is missing from the configured allowed origin
      patterns unless Railway env supplies it
- [x] Support standard environment-driven CORS origin configuration
- [x] Explicitly permit browser `OPTIONS` preflight
- [x] Run backend verification
- [x] Record outcome and required Railway env

**Outcome:**
- Backend CORS remains environment-driven and now accepts the standard
  `CORS_ALLOWED_ORIGINS` env var as a fallback to the existing
  `CORS_ALLOWED_ORIGIN_PATTERNS` var.
- Browser preflight requests are explicitly public in Spring Security.
- Production Railway env should set
  `CORS_ALLOWED_ORIGINS=https://eventorch.vercel.app`.

**Verification Notes:**
- Backend compile and `git diff --check` passed.

---

**Current Loop**: Required frontend environment URLs
**Feature**: Frontend deployment configuration
**Status**: Complete
**Started**: 2026-07-06

- [x] Locate frontend base URL fallbacks
- [x] Add required public env helper
- [x] Replace localhost fallbacks with required env reads
- [x] Add active ignored `.env.local` files for local Next.js apps
- [x] Replace auth route server fallbacks with required server env reads
- [x] Run frontend verification
- [x] Record outcome and verification limits

**Outcome:**
- Missing deployment env must be visible at build/runtime immediately.
- Backend and portal/vendor base URLs must come from active environment
  variables, not hardcoded localhost defaults.
- App and public portal HTTP clients now require `NEXT_PUBLIC_API_URL`.
- Planner app portal/vendor redirects now require `NEXT_PUBLIC_PORTAL_URL` and
  `NEXT_PUBLIC_VENDOR_URL`.
- Auth route handlers now require `BACKEND_API_URL` and `SESSION_SECRET`.
- Next build confirmed it loaded `.env.local`.

**Verification Notes:**
- Typecheck, targeted ESLint, targeted Prettier, production build with explicit
  env values, production build from active `.env.local`, and `git diff --check`
  passed.

---

**Current Loop**: UOB audience section width
**Feature**: Understanding of the Brief layout
**Status**: Complete
**Started**: 2026-07-06

- [x] Inspect current UOB chapter grid implementation
- [x] Make audience section span full width in the two-column chapter grid
- [x] Run targeted frontend verification
- [x] Record outcome and verification limits

**Outcome:**
- The audience breakdown needs horizontal room, so the audience section should
  span the full width of the `Who it is for and what they should experience`
  chapter.
- Added a section-level `wide` flag and applied it to the audience section.

**Verification Notes:**
- Eventorch typecheck, targeted ESLint, targeted Prettier, and
  `git diff --check` passed.
- Browser verification was unavailable because the Chrome DevTools connector is
  not installed.

---

**Current Loop**: Venue address fragment conflict fix
**Feature**: Understanding of the Brief venue projection
**Status**: Complete
**Started**: 2026-07-06

- [x] Trace why `San Jose` and `United States` become venue-address conflicts
- [x] Stop mapping venue city/country fields into the event address field
- [x] Treat venue-address fragments contained in the full form address as
      compatible, not contradictory
- [x] Add focused regression coverage
- [x] Run available verification
- [x] Record outcome and verification limits

**Outcome:**
- The full event-form address remains the more precise canonical address.
- Brief city/country facts stay available in UOB venue fields without creating
  planner resolution questions.
- `San Jose` and `United States` no longer compete with
  `150 West San Carlos Street, San Jose, California, USA` as replacement venue
  addresses.

**Verification Notes:**
- Backend compile and `git diff --check` passed.
- Focused backend test execution remains blocked by unrelated stale test imports
  during shared `compileTestJava`.

---

**Current Loop**: Audience breakdown and false conflict fix
**Feature**: Understanding of the Brief audience modeling
**Status**: Complete
**Started**: 2026-07-06

- [x] Read repository rules, memory, state, and current worktree
- [x] Add structured audience breakdown and derived count support
- [x] Suppress false attendee-count contradictions when the form matches an
      in-person audience segment
- [x] Render audience breakdown and derived counts in the UOB
- [x] Run backend/frontend verification
- [x] Record outcome and verification limits

**Outcome:**
- A brief that says `2000 in person; 75000 online registrations; 250 speakers,
  partners, media and production personnel onsite` no longer conflicts with an
  event form value of `2000` when that value is the in-person audience segment.
- The UOB preserves richer audience semantics with segment rows and derived
  onsite, online, and total-reach counts.

**Verification Notes:**
- Backend compile, Eventorch typecheck, targeted ESLint, targeted Prettier, and
  `git diff --check` passed.
- Focused backend test execution remains blocked by unrelated stale test imports
  during shared `compileTestJava`.
- Browser verification was unavailable because the Chrome DevTools connector is
  not installed.

---

**Current Loop**: Real-time clarification resolution updates
**Feature**: Planning issue resolution and UOB refresh
**Status**: Complete
**Started**: 2026-06-16

- [x] Trace why resolved conflict answers did not update all form values
- [x] Add event-field resolution support for canonical conflict field paths
- [x] Treat AI-inferred conflicts as brief clarifications during resolution
- [x] Merge resolved conflict answers into the draft UOB normalization
- [x] Expand React Query invalidation after issue resolution
- [x] Preserve date answers as canonical date-only values and format resolved
      date answers for display
- [x] Actively refetch visible event/UOB queries after resolving a planning
      issue
- [x] Run backend/frontend verification
- [x] Record outcome and verification limits

**Outcome:**
- Answering conflict questions now updates Event fields and UOB values without
  requiring a manual refresh, and unsupported canonical fields no longer fall
  through to `Awaiting client response`.
- Date conflict answers update as date-only values instead of timestamp or
  partial display strings.

**Verification Notes:**
- Backend compile, Eventorch typecheck, targeted ESLint, and `git diff --check`
  passed.
- Browser verification was unavailable because the Chrome DevTools connector is
  not installed.

---

**Current Loop**: UOB contradictions and open questions wiring
**Feature**: Brief mismatch projection
**Status**: Complete
**Started**: 2026-06-16

- [x] Trace why Access Bank brief conflicts did not appear in UOB
- [x] Append projection-created conflicts into the draft Understanding
- [x] Include AI-inferred conflict issues in planner/public clarification filters
- [x] Invalidate UOB and planning issue queries after brief upload
- [x] Run backend/frontend verification
- [x] Record outcome and verification limits

**Outcome:**
- Manual event form vs uploaded brief mismatches now surface as both UOB
  contradictions and open clarification questions for planner action.

**Verification Notes:**
- Backend compile, Eventorch typecheck, targeted ESLint, and `git diff --check`
  passed.
- Browser verification was unavailable because the Chrome DevTools connector is
  not installed.

---

**Current Loop**: Brief upload modal width
**Feature**: Plan dashboard brief upload dialog
**Status**: Complete
**Started**: 2026-06-16

- [x] Inspect shared UI dialog primitives and the dashboard usage
- [x] Widen only the `Upload event brief` dialog instance
- [x] Run frontend typecheck, targeted ESLint, and whitespace checks
- [x] Record outcome and verification limits

**Outcome:**
- The brief-upload modal now uses `sm:max-w-4xl`, giving the text area and
  uploaded filename row substantially more horizontal space.

**Verification Notes:**
- Eventorch typecheck, targeted ESLint, and `git diff --check` passed.
- Browser verification was unavailable because the Chrome DevTools connector is
  not installed.

---

**Current Loop**: Manual event fields vs brief conflict correction
**Feature**: Brief ingestion
**Status**: Complete
**Started**: 2026-06-16

- [x] Read repository rules, memory, state, and current worktree
- [x] Trace brief normalization, projection, and PlanningIssue creation
- [x] Preserve non-empty manual event fields during brief upload
- [x] Convert manual-vs-brief mismatches into conflict clarification issues
- [x] Add focused regression coverage
- [x] Run available backend verification and record test blocker

**Outcome:**
- Uploaded brief facts no longer override manually entered event form values.
- Conflicts become planner-facing `CONFLICTING_INFORMATION` open items through
  the existing `PlanningIssue` pipeline.

**Verification Notes:**
- Backend production compilation and `git diff --check` passed.
- Focused test execution is blocked by unrelated stale backend test imports
  during `compileTestJava`.

---

**Current Loop**: Onboarding team and client directory
**Feature**: Planner onboarding
**Status**: Complete
**Started**: 2026-06-15

- [x] Inspect organization/client ownership and onboarding contracts
- [x] Add organization client-directory persistence and API
- [x] Add reusable team and client setup sections to onboarding
- [x] Connect saved clients to event-level client contacts
- [x] Run backend, frontend, migration, and production-build verification
- [x] Record outcome and changed files

**Outcome:**
- Planners can prepare their organization team and client directory before
  entering the dashboard.
- Event-specific client contacts can be selected from the saved directory,
  preserving correct ownership without repeated data entry.

**Verification Notes:**
- Backend compilation and runtime startup passed.
- Flyway validated 90 migrations and V90 is applied successfully.
- Frontend typecheck, targeted ESLint, focused Vitest, Prettier, production
  build, and `git diff --check` passed.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed.

---

**Current Loop**: Core event details readiness correction
**Feature**: Plan foundation
**Status**: Complete
**Started**: 2026-06-15

- [x] Trace the readiness check and its loaded records
- [x] Compare generated Event Details with persisted plan fields
- [x] Align readiness with canonical Event Details
- [x] Rename the planner-facing checklist label
- [x] Add regression coverage and run available verification
- [x] Record outcome and verification limits

**Outcome:**
- Existing generated events no longer fail because
  `corporate_event_plans.event_summary` is blank while `events.description`
  contains the generated summary.
- Single-day events no longer require a duplicate end date.
- The checklist now says `Core event details confirmed`.

**Verification Notes:**
- Backend production compilation and `git diff --check` passed.
- Focused test execution is blocked by unrelated stale backend test imports
  during `compileTestJava`.

---

**Current Loop**: Planner-facing contradiction copy
**Feature**: Understanding of the Brief
**Status**: Complete
**Started**: 2026-06-15

- [x] Read repository rules, required memory/state, and current worktree
- [x] Trace contradiction generation and rendering
- [x] Prefer planner-facing resolution copy over schema field comparisons
- [x] Add focused regression coverage and run verification
- [x] Audit clarification-question eligibility and recent stored analysis
- [x] Record outcome and changed files

**Outcome:**
- Contradictions display planner-facing resolution copy without a duplicated
  schema field comparison.
- Technical comparisons are used only as fallback copy and map
  `budget.categories` to `Estimated spend`.
- Clarification questions are currently limited to five missing blocker fields.
  Assumptions marked `needsReview=true` do not become questions.

**Verification Notes:**
- Focused Vitest passed: 2 tests.
- Typecheck, targeted ESLint, Prettier, and `git diff --check` passed.
- The package test script unintentionally ran the full suite and found eight
  unrelated stale failures in `open-items-panel.test.tsx`.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed.

---

**Current Loop**: Plan Engine event identity correction
**Feature**: Brief-created event naming and routing
**Status**: Complete
**Started**: 2026-06-15

- [x] Read repository rules, required memory/state, and current worktree
- [x] Trace slug generation and query the current event record
- [x] Synchronize event name, slug, and code during brief projection
- [x] Return and route with the final brief-derived event slug
- [x] Invalidate stale event-list data after brief ingestion
- [x] Canonicalize historical generated slug URLs
- [x] Add focused regression coverage and run verification
- [x] Record outcome and changed files

**Outcome:**
- The temporary `Drafting event…` identity no longer leaks into Plan Engine
  navigation after brief analysis.
- Event identity cannot drift because renaming regenerates slug and event code.
- Previously leaked slugs remain compatible through their UUID suffix and are
  replaced in the browser with the current canonical slug.

**Verification Notes:**
- Backend production compilation, frontend typecheck, targeted ESLint, three
  focused tests, production build, and `git diff --check` passed.
- Live authenticated API verification confirmed the historical drafting slug
  resolves to the current event identity.
- Focused backend tests are blocked by unrelated stale imports across the
  shared test source set.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed.

---

**Current Loop**: Service status semantics and request retry correction
**Feature**: Event overview and session/event request handling
**Status**: Complete
**Started**: 2026-06-15

- [x] Read repository rules, required memory/state, logs, and current worktree
- [x] Trace service status, refresh rotation, and missing-event retries
- [x] Restore distinct on-track, not-ready, and at-risk semantics
- [x] Coalesce refresh requests and stop missing-event query retries
- [x] Add focused regression coverage and run verification
- [x] Record outcome and changed files

**Outcome:**
- `Not ready` is not treated as a semantic alias for `At risk`.
- The overview shows only actual `ok` and `risk` counts; warning services remain
  represented in the Services table.
- Concurrent 401 responses share one refresh operation.
- Missing event identifiers fail once per event data source instead of being
  retried repeatedly.

**Verification Notes:**
- Typecheck, targeted ESLint, two focused tests, Prettier, production build,
  and `git diff --check` passed.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed.

---

**Current Loop**: Overview service health count correction
**Feature**: Event overview
**Status**: Complete
**Started**: 2026-06-15

- [x] Read repository rules, required memory/state, and current worktree
- [x] Trace Overview and Services status calculations
- [x] Align the at-risk count with readiness tone
- [x] Add regression coverage and run frontend verification
- [x] Record outcome and changed files

**Outcome:**
- `ok` services count as on track.
- Every other service tone counts as at risk, so the two counts always cover
  all services and services needing attention cannot be reported as zero.

**Verification Notes:**
- Typecheck, targeted ESLint, focused Vitest, Prettier, production build, and
  `git diff --check` passed.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed and no local Eventorch runtime was active.

---

**Current Loop**: Overview service health simplification
**Feature**: Event overview
**Status**: Complete
**Started**: 2026-06-15

- [x] Read repository rules, required memory/state, and current worktree
- [x] Locate the overview service-health card
- [x] Remove percentage readiness and secondary card details
- [x] Run frontend verification
- [x] Record outcome and changed files

**Outcome:**
- The Overview service-health card contains only the on-track and at-risk
  service counts.
- Percentage readiness and all other details were removed from that card.

**Verification Notes:**
- Typecheck, targeted ESLint, Prettier, production build, and
  `git diff --check` passed.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed and no Eventorch runtime was active.

---

**Current Loop**: Planning artifact and workspace gate correction
**Feature**: Planning lifecycle and coordination handover readiness
**Status**: Complete
**Started**: 2026-06-15

- [x] Trace manual event, UOB, Big Idea, workspace, and readiness gates
- [x] Allow Big Idea generation from a generated UOB draft
- [x] Allow workspace initialization after UOB and Big Idea generation
- [x] Keep UOB and Big Idea approvals in coordination handover readiness
- [x] Prevent empty workstreams/services from inflating readiness coverage
- [x] Add focused backend and frontend regression tests
- [x] Run compilation, typecheck, lint, focused tests, and diff checks
- [x] Record verification limits and outcome

**Outcome:**
- Artifact existence controls when planning work can begin.
- Approval controls when the plan can be handed to coordination.
- Manual events without generated planning artifacts are explicitly not ready.

**Verification Notes:**
- Backend production compilation passed.
- Eventorch typecheck and targeted ESLint passed.
- Focused frontend tests passed: 3 tests.
- `git diff --check` passed.
- Backend tests remain blocked by unrelated stale test imports.

---

**Current Loop**: Navigation convergence repair (continued)
**Feature**: Canonical event routes and responsive navigation
**Status**: Complete
**Started**: 2026-06-15

- [x] Re-read `CLAUDE.md`, required memory/state, and current worktree
- [x] Identify root cause: flex body layout cannot collapse rails with min-w-96 children
- [x] Restore CSS grid body layout with explicit column widths
- [x] Replace Button toggle components with plain button elements
- [x] Verify typecheck, lint, tests, redirects, and rendered navigation
- [x] Run authenticated browser audits at 390x844, 1155x650, 1400x900
- [x] Record outcome and changed files

**Root Cause:**
The DesignShell body used `flex flex-col xl:flex-row` with rail widths set to
`xl:!w-0` when collapsed. CSS flex items default to `min-width: auto`, which
prevents shrinking below the content's minimum size. The inner `xl:min-w-96`
div in each rail forced a minimum width of 384px, making `w-0` ineffective.

**Fix:**
Restored the old CSS grid layout (`grid-cols-[391px_minmax(0,1fr)_391px]` →
`grid-cols-[0px_minmax(0,1fr)_0px]` etc.) which forces grid column widths to
exact pixel values regardless of child content min-width. Also replaced `Button`
toggle components with plain `<button>` elements using the proven old styling.

**Outcome:**
- Plan page sidebar toggles collapse and expand correctly in both directions.
- All canonical navigation items and Plan/Delivery sub-navigation intact.
- No overflow at any tested viewport.
- All unrelated financial-control and backend changes preserved.

**Verification Notes:**
- `pnpm --filter eventorch typecheck`: passed.
- Targeted ESLint: passed (no errors).
- Focused Vitest: 3 passed.
- `git diff --check`: passed.
- Browser audit at 390x844: no overflow, stacked rails correct.
- Browser audit at 1155x650: no overflow, stacked rails correct.
- Browser audit at 1400x900: 3-column grid, left/right rails toggle correctly.

---

**Current Loop**: Navigation convergence implementation
**Feature**: Canonical event routes and actor navigation
**Status**: In progress
**Started**: 2026-06-15

- [x] Read `CLAUDE.md`, required memory/state, and canonical roadmap
- [x] Map current views to canonical routes and navigation state
- [x] Implement event Overview and canonical event navigation
- [x] Add Plan, Delivery, Budget, People, and service routes
- [x] Add compatibility redirects and update internal links
- [ ] Verify typecheck, lint, tests, routes, and rendered navigation
- [ ] Record outcome and changed files

**Implementation Notes:**
- The primary event shell now exposes Overview, My Work, Plan, Delivery,
  Budget, Files, People, and Activity.
- Plan and Delivery use contextual sub-navigation instead of parallel top-level
  route concepts.
- Canonical pages reuse the current planning, services, risks, dependencies,
  financial-control, people, activity, RFP, and service-workspace views.
- Legacy planning, coordination, and event-level tool-catalogue routes redirect
  to canonical destinations.
- Event creation, event switching, service links, vendor sourcing links, and
  service breadcrumbs now generate canonical URLs.
- TypeScript typecheck passes.

---

**Current Loop**: Canonical navigation convergence
**Feature**: Event workspace information architecture and actor flow
**Status**: Complete
**Started**: 2026-06-15

- [x] Read `CLAUDE.md`, required memory, and canonical product goal
- [x] Confirm the event-level tool catalogue conflicts with canonical IA
- [x] Map planner, team, client, and vendor entry points and handoffs
- [x] Add explicit frontend route and redirect rules to the roadmap
- [x] Verify documentation consistency and record the outcome

**Outcome:**
- The event workspace is now defined as the complete event shell, not a
  top-level tool-catalogue route.
- The service workspace remains the one valid contextual workspace for a
  service shared across planning, delivery, vendors, tasks, costs, and history.
- Canonical planner navigation is Overview, My Work, Plan, Delivery, Budget,
  Files, People, and Activity.
- Legacy planner routes have explicit canonical destinations and redirect
  requirements.
- Planner, planning-team, client, and vendor handoffs now have explicit
  navigation and permission boundaries.
- Navigation convergence is a required gate before Phase 5 frontend work.

---

**Current Loop**: V88 Flyway checksum recovery
**Status**: Complete
**Started**: 2026-06-15

- [x] Confirm checksum mismatch and applied migration version
- [x] Identify post-application edits to V88
- [x] Restore V88 original definition
- [x] Move follow-up constraints to V89
- [x] Verify Flyway validation and application startup

**Outcome:**
- V88 again matches the applied checksum `2024591218`.
- V89 applied successfully.
- Spring Boot completed startup in 9.172 seconds on port 8080.
- Verification server was stopped after startup confirmation.

---

**Current Loop**: Phase 4 Financial Control
**Feature**: Financial ledger and closeout workflow
**Status**: Complete
**Started**: 2026-06-14
**Updated**: 2026-06-14

**Phase Gates:**
- [x] Read `CLAUDE.md` and canonical product goal
- [x] Consult required memory and state
- [x] Inspect existing budget, proposal, approval, and activity foundations
- [x] Introduce financial persistence through a new Flyway migration
- [x] Refactor budget persistence behind application ports
- [x] Implement financial-control application service and HTTP API
- [x] Synchronize accepted vendor proposals into commitments
- [x] Extend the planner Budget workspace
- [x] Add principal workflow and permission-boundary tests
- [x] Run backend, frontend, and diff verification
- [x] Record final outcome and changed files

**Architecture Notes:**
- Controllers remain HTTP-only translators with one application-service call
  per handler.
- Application services depend on ports, not infrastructure repositories.
- Frontend service calls remain behind `HttpAdapter`.
- New UI composition must reuse `@eventorch/ui` and token-backed utilities.

**Outcome:**
- Phase 4 financial records persist estimates, quotes, commitments, invoices,
  payments, and signed allocation changes.
- Accepted vendor proposals automatically create one commitment and create a
  linked allocation when needed.
- Financial summaries expose allocation, commitment, invoice, payment,
  outstanding, and variance totals.
- Event activity records budget and financial mutations.
- Planner Budget workspace can enter and inspect financial records.

**Verification Notes:**
- Backend production compilation passed.
- Eventorch typecheck and targeted ESLint passed.
- `git diff --check` passed.
- Full frontend tests remain red only on 8 known stale Open Items assertions.
- Backend tests remain blocked by unrelated stale test compilation.
- Browser verification was unavailable because the Chrome DevTools browser
  tool is not installed in this environment.

---

**Current Loop**: Architecture Compliance Fixes
**Feature**: Audit Finding Remediation
**Status**: Complete
**Started**: 2026-06-14
**Updated**: 2026-06-14

**Phase Gates:**
- [x] Startup memory/state review
- [x] Codebase discovery
- [x] Fix 1: Application services → port interfaces
- [x] Fix 2a: ProposalController refactor
- [x] Fix 2b: ClientPortalController refactor
- [x] Fix 2c: CorporateEventPlanController split (620→256 lines)
- [x] Fix 4: Quarantine deleted routes
- [x] Fix 5: Portal pages use service wrappers
- [x] Fix 6: Arbitrary Tailwind values
- [x] Fix 8: State documentation update
- [x] Verification

**Outcome:**
- All 6 CLAUDE.md rule violations from the audit addressed.
- `ExternalPortalAccessService` and `ClientPortalService` now depend on port interfaces.
- `ProposalController` and `ClientPortalController` each call exactly one service per handler.
- `CorporateEventPlanController` split from 620 to 256 lines across 6 controllers.
- 4 deleted routes recovered from git and quarantined under `depricated/`.
- Portal review pages now use `BigIdeaReviewService`/`BriefUnderstandingReviewService` wrappers.
- Arbitrary Tailwind values replaced with token-backed alternatives.
- `EventCollaborationPort` extended with `findEventByIdOrSlug()` for cross-controller slug resolution.
- New backend controllers: `BigIdeaController`, `PlanIntelligenceController`, `OpenItemConversionController`, `ServiceDeliverableController`, `ServiceTaskController`, `ServiceLifecycleController`.
- New port interfaces: `EventClientContactPort`, `BigIdeaReviewTokenPort`.
- New service: `ServiceLifecycleTransitionService`.

**Known Remaining Technical Debt:**
- Portal review pages still import rendering components from `@eventorch/event-app` (BigIdeaBlueprintCard, BriefUnderstandingDocument, ClientClarificationSurvey) - requires extracting to `@eventorch/public-portals`.
- Portal `tsconfig.json` still couples to eventorch-app source paths for component resolution.
- Fix 3 (principal workflow and permission-boundary tests) deferred to a dedicated testing sprint.
- Backend compilation not verified (no JDK in environment).
- Frontend tests not run (pre-existing stale test dependencies).

**Verification Notes:**
- `pnpm --filter eventorch typecheck`: ✅
- `pnpm --filter @eventorch/ui typecheck`: ✅
- `pnpm --filter @eventorch/public-portals typecheck`: ✅
- `pnpm --filter @eventorch/portal typecheck`: ✅
- `pnpm --filter @eventorch/vendor typecheck`: ✅
- `git diff --check`: ✅
- Applied Flyway migrations not modified: ✅
- No imports from `depricated/`: ✅

---
- [x] Incomplete task gate
- [x] Skill workflow loaded
- [x] Codebase discovery
- [x] Architecture proposal
- [x] Backend implementation
- [x] Frontend implementation
- [x] Verification
- [x] State update

**Current Phase**: Canonical client stakeholder portal, vendor portal, and
internal planner-team flows are now unified around one external collaboration
model

**Outcome**:
- Internal planning-team users remain in the authenticated planner dashboard,
  with workspace invites as their only team-access flow.
- Client stakeholders now receive portal membership from saved client contacts
  and handle governance requests in the standalone client portal.
- Vendors now receive service invitations that land in the standalone vendor
  portal, where they submit or decline quotes tied to the service request.
- Planner-side proposal authoring was removed from the active RFP flow so
  vendors, not planners, originate quotes.
- Legacy public governance/vendor routes and dead duplicate handlers were
  removed from active code and quarantined under `depricated/`.

**Verification Notes:**
- Backend `compileJava --rerun-tasks` passed.
- Eventorch app, public-portals package, portal app, and vendor app typechecks
  passed.
- Targeted ESLint for the planner governance UI passed.
- `git diff --check` passed.
- Full Eventorch app lint still reports unrelated pre-existing warnings in
  unchanged files.
- Standalone production builds remain blocked in this sandbox by a Turbopack
  child-process `Operation not permitted` error while processing app CSS.
- Browser-tool verification was not run because the Chrome DevTools browser
  tool is not available in this environment.

**Next Step**: Start Phase 4 Financial Control with the first invoice,
commitment, and payment workflow slice.

## 2026-06-11 Work Chunk

- Consulted `CLAUDE.md` and required project memory after the user requested a
  compliance audit.
- Moved the reusable AI-generated marker into `@eventorch/ui`.
- Removed arbitrary Tailwind values from the new component.
- Replaced decorative AI-section numbers with the shared sparkle marker.
- Targeted ESLint passed for the shared marker and all changed consumers.
- `@eventorch/ui` and Eventorch app typechecks passed.
- Production Next.js build passed after the compliance correction.
- Generated Next.js and TypeScript cache files were restored.

## 2026-06-11 Understanding of the Brief — Completion

- Verified all 28 changed/new files (13 untracked, 15 modified) form a coherent
  feature spanning backend domain + persistence + API + frontend dashboards.
- Backend: `BriefUnderstanding`, `BriefUnderstandingVersion` entities;
  `BriefUnderstandingStatus` enum; JPA repos; `BriefUnderstandingService`
  (create/get/confirm/confirmedNormalization); `BriefUnderstandingResponse` DTO;
  `V70__brief_understanding_versions.sql` migration; controller endpoints
  (`GET /understanding`, `POST /understanding/confirm`).
- Integration: `BriefIngestionService` creates/updates draft on every brief
  submit; `BigIdeaGenerationService` gates on confirmed understanding;
  `CorporatePlanGenerationService` gates on confirmed understanding + approved
  Big Idea; backward-compat fallback to `BriefAnalysisService.getNormalization`
  for plans without understanding records.
- Frontend: `BriefUnderstandingDocument`, `PlanningInitializationControl`,
  `UnderstandingFieldList` components; `BriefUnderstanding` TypeScript type;
  service methods + React Query hooks; `plan-dashboard.tsx` lifecycle flow
  (draft → confirm → Big Idea → initialize workspace); `external-brief-page.tsx`
  and `event-prompt-input.tsx` no longer call `generatePlan` during intake.
- Tests: `BriefUnderstandingServiceTest` (3 tests: legacy path, unconfirmed
  gate, confirmation snapshot); `ReadinessScoringTest` constructor updated.
- Verification: `@eventorch/ui` typecheck ✅, Eventorch app typecheck ✅,
  targeted ESLint (new components) ✅, production Next.js build ✅, no arbitrary
  Tailwind values in new components ✅.
- Backend compilation not run (no JDK in this environment); pre-existing
  backend test blocker (stale tests importing removed `PlanningBrief` types)
  remains.
