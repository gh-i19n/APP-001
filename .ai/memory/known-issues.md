# Known Issues & Technical Debt

- **Issue**: Repo-wide cleanup pass — dead code quarantined, stray runtime artifacts untracked, frontend tests reorganized into per-directory `__tests__/` folders.
- **Impact**: Smaller active surface; `git status` no longer tracks build/runtime artifacts; test location now has an explicit convention.
- **Mitigation Plan**: Quarantined 12 zero-reference files to `depricated/` (paths preserved, per CLAUDE.md): frontend — `insight-panel.tsx`, `lifecycle-rail.tsx`, `orchestration-dashboard-header.tsx`, `orchestration-sidebar-slots.tsx`, `planning-team-picker.tsx`, `service-card.tsx` + its near-duplicate `planning-service-card.tsx`, `format-field-path.ts`, `audience-editor.tsx`; backend — `UpdateFieldRequest.java`, `ClassificationResponse.java`, `InvitationDecision.java`. Verified each had zero references before moving (backend repository/adapter/`*Handler` classes were checked against Spring's structural wiring — `implements *Port` / `@Component implements ResolutionHandler` — before being ruled NOT dead, since those are false positives under naive grep). Separately untracked (not quarantined — generated/runtime, not implementation): 8 committed `tsconfig.tsbuildinfo` files, `data/uploads/` (10 files), `var/dev-messages.jsonl`; added `*.tsbuildinfo`, `data/`, `var/` to root `.gitignore`. Moved all 15 frontend test files from colocation into a `__tests__/` subfolder of their existing directory (e.g. `src/lib/http/token-manager.test.ts` → `src/lib/http/__tests__/token-manager.test.ts`), fixing relative imports; this also gives meaning to `client/turbo.json`'s previously-dangling `__tests__/**` task-input glob. Verified: frontend + `@eventorch/ui` typecheck, targeted ESLint, full Vitest (all 15 relocated tests pass from their new location; the 8 pre-existing `open-items-panel`/`add-service-form` failures are unchanged and unrelated), production build, backend `compileJava`/`compileTestJava`/full `test` suite all green. `.github/workflows/ci.yml` is fully commented out (CI disabled) — flagged but left as-is, outside this cleanup's scope.
- **Date**: 2026-07-18

Format:
- **Issue**: Brief description
- **Impact**:
- **Workaround**:
- **Mitigation Plan**:
- **Date**: YYYY-MM-DD

---

- **Issue**: Backend integration tests cannot load the Spring context: `briefUnderstandingReviewEmailService` requires an `EmailDeliveryPort` bean that is absent in the test profile (fallout from the 2026-07-08 SMTP→Resend refactor), and the H2 test datasource never creates the `eventorch` schema.
- **Impact**: 30 of 111 backend tests fail on context load (`EventControllerIntegrationTest`, `OrganizationRegistrationControllerIntegrationTest`, `ApprovePlanGateTest`, `EventorchApplicationTests`). Separately, `ServiceCoordinationServiceTest` (2, unnecessary stubbings) and `BriefUnderstandingServiceTest` (1, NPE) fail on pre-existing drift. These failures predate and are unrelated to the 5C stage model work.
- **Workaround**: Focused unit/domain tests without a Spring context run cleanly (e.g. `EventStageLifecycleTest`).
- **Mitigation Plan**: Register the no-op email gateway (or a test double) for the test profile, add `CREATE SCHEMA IF NOT EXISTS eventorch` to the test datasource init, and repair the three drifted unit tests in a dedicated testing pass.
- **Date**: 2026-07-09

---

- **Issue**: Nine stale backend test files written against removed APIs (`MissingField`, `PlanningBrief`, old `approveBigIdea`/`CorporateEventNormalization` signatures) blocked shared `compileTestJava` for a month, preventing all focused backend test execution.
- **Impact**: No backend test could run in any session since mid-June; every state entry recorded the blocker.
- **Workaround**: None was applied for weeks; tests were simply skipped.
- **Mitigation Plan**: Resolved on 2026-07-09 — the nine files were quarantined under `depricated/server/src/test/...` (repository-relative paths preserved). `compileTestJava` is green again. The quarantined tests need rewriting against current APIs if their coverage is still wanted: 3 open-item conversion tests, `CreateServiceRequirementTest`, `BriefUnderstandingAnswerMergeServiceTest`, `CorporatePlanGenerationE2eTest`, `CorporateEventCatalogTest`, `PlanningIssuePatchApplierTest`, `BigIdeaReviewServiceTest`.
- **Date**: 2026-07-09

---

- **Issue**: Flyway checksum mismatch recurred when an already-applied planning migration was edited after local database application.
- **Impact**: Spring Boot startup failed during Flyway validation before Hibernate initialized. V19 was applied in the local database with checksum `-1176081516`, while the edited local file resolved to `1327454596`.
- **Workaround**: Restore the applied migration bytes and place follow-up schema changes in the next versioned migration. Do not use `flyway repair` as a code fix unless the operator explicitly chooses to repair a local-only database.
- **Mitigation Plan**: Resolved on 2026-05-26 by restoring V19 to the applied checksum and adding `V20__plan_patch_application_metadata.sql` for `plan_patch.failure_reason` and `plan_patch.updated_at`.
- **Date**: 2026-05-26

---

- **Issue**: Plan Agent document-style brief extraction dropped labeled event names and missed budget/attendance ranges from professional briefs.
- **Impact**: A pasted event brief containing explicit `EVENT NAME`, budget, and attendance sections could still produce a generic event name or repeated missing-field prompts, making the agent appear to hallucinate.
- **Workaround**: Use deterministic label/value parsing for structured brief text before conversational fallback extraction.
- **Mitigation Plan**: Resolved on 2026-05-24 by adding event-name support to the draft contract, generic label parsing for event name / budget / attendance fields, `/plan-engine/propose` reuse of deterministic brief interpretation, and regression coverage for a professional launch brief.
- **Date**: 2026-05-24

---

- **Issue**: Plan Agent draft merging can preserve stale facts when the user later corrects attendee count, budget, or event type.
- **Impact**: The agent can acknowledge a corrected value in AI budget notes while the authoritative draft and deterministic reply still show the old value, making the conversation appear memoryless or inconsistent.
- **Workaround**: Latest high-confidence AI values and deterministic fallback values should override existing draft values for correction-friendly fields. Location is more conservative: deterministic fallback fills missing location, while existing location is preserved unless AI supplies a trusted correction.
- **Mitigation Plan**: Resolved on 2026-05-22 by changing `PlanDraftMerger` precedence, adding loose venue phrase extraction, and adding regression coverage for the conference 300-to-5000 attendee correction transcript plus birthday-party recognition.
- **Date**: 2026-05-22

---

- **Issue**: Plan Agent location extraction can feel memoryless or wrong when bare fallback parsing accepts greetings as locations.
- **Impact**: A greeting like `hi there` can be stored as `location hi there`, so the agent appears to remember the wrong thing from the current conversation.
- **Workaround**: Bare location extraction must only accept location-shaped text such as names ending in `nigeria`, `state`, `town`, or `city`. Greeting and free-form text should require explicit location cues like `in Lagos`, `at ...`, or venue phrases.
- **Mitigation Plan**: Resolved on 2026-05-22 by making bare location suffixes mandatory and adding regression coverage for `hi there`.
- **Date**: 2026-05-22

---

- **Issue**: Plan Agent intake feels memoryless when deterministic replies do not echo captured draft facts, and attendee extraction is too brittle for approximate participant phrasing.
- **Impact**: Users can provide context such as `school end of year party` and `about 2000 kids`, but the agent may repeat attendee questions or fail to show what it has already remembered.
- **Workaround**: Deterministic replies should summarize captured facts and remaining required fields on every incomplete turn. Attendee extraction should require participant intent nouns, not a tiny event-specific noun list.
- **Mitigation Plan**: Resolved on 2026-05-22 by broadening attendee extraction around participant nouns, preserving ambiguity safeguards, and changing incomplete-turn replies to state captured facts plus missing details.
- **Date**: 2026-05-22

---

- **Issue**: Plan Agent optional-answer loop can recur if deterministic extraction misses natural Nigerian party phrasing or lets AI optional prompts outrank required missing fields.
- **Impact**: A user can provide event type, guest count, and budget, then answer a style detail such as `casual gathering` and see the intake reset to generic questions or a tiny incorrect budget.
- **Workaround**: Keep required-field prompts deterministic: parser facts are authoritative, greetings are not locations, and AI `reply` / `plannerQuestions` must not override required missing-field flow.
- **Mitigation Plan**: Resolved on 2026-05-22 by accepting singular `guest`, birthday/social event phrasing, `casual` complexity, removing `with` as a budget trigger, ignoring greeting-only locations, and adding a transcript regression test.
- **Date**: 2026-05-22

---

- **Issue**: Plan Agent natural-language extraction can regress when broad budget patterns capture nearby date numbers or when venue/date phrasing lacks explicit keywords.
- **Impact**: User facts can be acknowledged in one turn and then treated as missing later, causing repeated questions and a poor intake experience.
- **Workaround**: Keep budget extraction split by safe intent patterns: budget-prefixed plain numbers, personal budget phrases, and explicit currency/multiplier amounts. Add transcript-level tests for real user phrasing before changing parser regexes.
- **Mitigation Plan**: Resolved on 2026-05-22 by adding targeted parser paths for `5 million naira`, `budget of 8000000`, month/day dates without year, and venue phrases such as `using ikorodu town hall`.
- **Date**: 2026-05-22

---

- **Issue**: DeepSeek Plan Agent follow-up questions can create a stale question loop if AI output is treated as authoritative after deterministic required fields are complete.
- **Impact**: Planners who already supplied event type, attendees, budget, and location can still be asked for the same or optional details, blocking a smooth plan preview experience.
- **Workaround**: Keep deterministic `missingFields` as the only readiness/question gate; use AI for budget notes and optional service suggestions, not for blocking readiness once `missingFields` is empty.
- **Mitigation Plan**: Resolved on 2026-05-22 by suppressing `nextQuestion` and `plannerQuestions` when deterministic required fields are complete, using deterministic completion copy, and adding regression coverage for the two-turn Lagos wedding scenario.
- **Date**: 2026-05-22

---

- **Issue**: DeepSeek Plan Agent responses may return list-valued JSON fields such as `budgetNotes` or `plannerQuestions` as a blank string or single string, despite the prompt asking for arrays.
- **Impact**: Direct record binding can fail with Jackson coercion errors and force the Plan Agent to discard AI insight.
- **Workaround**: Normalize AI response content through a JSON-tree adapter before building `PlanningAgentInsight`.
- **Mitigation Plan**: Resolved on 2026-05-22 by parsing DeepSeek content defensively and adding regression coverage for `budgetNotes: ""` and scalar list fields.
- **Date**: 2026-05-22

---

- **Issue**: Frontend full lint currently fails because `apps/eventorch-app/app/api/auth/session/route.ts` has unused `cookies` and `verifyMeta` imports.
- **Impact**: `pnpm --filter eventorch lint` exits non-zero with warnings-as-errors, even when targeted event-module lint passes.
- **Workaround**: Run targeted ESLint for changed files when verifying unrelated frontend work, or remove the unused imports in a cleanup chunk.
- **Mitigation Plan**: Resolved on 2026-05-20 by removing the dead imports and verifying `pnpm --filter eventorch lint`.
- **Date**: 2026-05-13

---

- **Issue**: JetBrains-bundled `@tailwindcss/language-server (Default) 0.14` does not auto-detect Tailwind in `client/eventorch/**` or `client/eventorch/packages/ui/**`, so IntelliSense (autocomplete, hover, lint) is missing even though the build works.
- **Impact**: Editor IntelliSense gone for all Tailwind classes in the frontend monorepo. Build (PostCSS/`@tailwindcss/postcss`) is unaffected.
- **Root Cause**: Project uses Tailwind v4 (CSS-first config, no `tailwind.config.*`). IDE root is `/APP-001` but Tailwind lives at `client/eventorch/`. The only CSS containing `@import "tailwindcss"` is `client/eventorch/apps/eventorch-app/app/globals.css`. `packages/ui/src/styles/global.css` is a partial without that import, so the LS never registers a Tailwind root for `packages/ui/**`. The LS in this version also doesn't reliably bind out-of-workspace files via the `@source` directive in monorepos opened at a parent of the workspace root.
- **Fix**: Set `tailwindCSS.experimental.configFile` to map `client/eventorch/apps/eventorch-app/app/globals.css` → `[client/eventorch/apps/eventorch-app/**, client/eventorch/packages/ui/**]`. Committed `.vscode/settings.json` + `.idea/tailwindcss.xml`. In JetBrains, paste the same JSON into Settings → Languages & Frameworks → Style Sheets → Tailwind CSS → Configuration, then File → Invalidate Caches → Restart, then Tools → Tailwind CSS → Restart Service.
- **Date**: 2026-05-13

---

- **Issue**: `TenantContext.getOrganizationId()` throws `IllegalStateException` (500) on authenticated requests to `/api/v1/events` because `TenantFilter` runs before `BearerTokenAuthenticationFilter` in the security filter chain.
- **Impact**: All authenticated API endpoints return 500 instead of data.
- **Root Cause**: `SecurityConfiguration` placed the `TenantFilter` using `.addFilterAfter(tenantFilter, UsernamePasswordAuthenticationFilter.class)`, but in an OAuth2 resource server configuration, `UsernamePasswordAuthenticationFilter` is not in the chain. Spring Security positioned the filter at a default location before `BearerTokenAuthenticationFilter`, so the JWT was authenticated AFTER the tenant context was populated (i.e., never populated).
- **Fix**: Changed to `.addFilterAfter(tenantFilter, BearerTokenAuthenticationFilter.class)` so the JWT is authenticated first, then the tenant context is populated from its claims.
- **Date**: 2026-05-13

---

## Production Readiness Review — 2026-05-14

Findings from a full-application industry-standard review (backend + frontend). Severity tags: 🔴 Blocking | 🟠 Major | 🟡 Minor.

---

- **Issue**: 🔴 Race condition on `Event` counters — `totalServices`, `completedServices`, `blockedServices` are mutated via `this.field++` with no JPA optimistic-lock column.
- **Impact**: Two concurrent service-status mutations can read the same counter, both increment, and overwrite each other — denormalised stats drift from reality under load. Violates AC-008 (counter consistency).
- **Workaround**: None.
- **Mitigation Plan**: Add `@Version Long version` to `Event` entity; let JPA throw `OptimisticLockException` on concurrent writes and retry at the service boundary.
- **File**: `server/src/main/java/org/i19n/eventorch/modules/event/domain/Event.java:59-66`
- **Date**: 2026-05-14

---

- **Issue**: 🔴 No server-side auth enforcement on the Next.js dashboard. No `middleware.ts` exists; protection is purely client-side via `useSession()` + `router.push()` in the dashboard layout.
- **Impact**: Unauthenticated users render protected HTML before the redirect fires (FOUC of private UI, leaks structure, defeats SSR for protected routes).
- **Workaround**: None for production.
- **Mitigation Plan**: Add `client/apps/eventorch-app/middleware.ts` that reads the httpOnly session cookie, validates it, and 302s unauthenticated requests to `/login` before any RSC streams.
- **File**: `client/apps/eventorch-app/` (middleware missing)
- **Date**: 2026-05-14

---

- **Issue**: 🔴 CI pipeline references the obsolete `client/eventorch/` path after the directory was moved to `client/`.
- **Impact**: Every CI run fails on pnpm lockfile resolution; frontend cannot build or test in CI.
- **Workaround**: Local-only verification.
- **Mitigation Plan**: Update `working-directory` and `cache-dependency-path` to `client/`.
- **File**: `.github/workflows/ci.yml:51,61`
- **Date**: 2026-05-14

---

- **Issue**: 🔴 `TenantContext.getOrganizationId()` throws `IllegalStateException` (500) when the principal is null on public endpoints. The filter-order fix from 2026-05-13 addressed authenticated requests, but unauthenticated paths still risk hitting the tenant lookup.
- **Impact**: Public endpoints (login, register, health) can 500 instead of returning their intended response if any handler chain touches `TenantContext`.
- **Workaround**: Keep unauthenticated handlers free of any service that reads `TenantContext`.
- **Mitigation Plan**: Add a permitAll bypass in `TenantFilter` for public endpoints, or make `getOrganizationId()` return `Optional<UUID>` and force callers to handle the absent case.
- **File**: `server/src/main/java/org/i19n/eventorch/shared/infrastructure/SecurityConfiguration.java:51`, `TenantContext`, `TenantFilter`
- **Date**: 2026-05-14

---

- **Issue**: 🟠 No method-level authorisation (`@PreAuthorize` / `@Secured`) anywhere on controllers or services. Tenant isolation rests entirely on `tenantContext.getOrganizationId()` being trusted.
- **Impact**: Any authenticated user in an org can perform any action within that org regardless of role (ORG_ADMIN vs ORG_MEMBER). Role escalation paths are not validated.
- **Workaround**: None.
- **Mitigation Plan**: Add method-level authorisation guards; validate JWT role claim against DB on sensitive mutations.
- **File**: All `modules/*/interfaces/*Controller.java`
- **Date**: 2026-05-14

---

- **Issue**: 🟠 CORS allow-list is hardcoded to `http://localhost:3003`.
- **Impact**: Cannot deploy to any non-local environment without a code change; silently breaks or leaks in staging/prod.
- **Workaround**: Local-only.
- **Mitigation Plan**: Drive from `${CORS_ALLOWED_ORIGINS:}` env var, comma-split.
- **File**: `server/src/main/java/org/i19n/eventorch/shared/infrastructure/CorsConfigurationProvider.java:17`
- **Date**: 2026-05-14

---

- **Issue**: 🟠 No generic `@ExceptionHandler(Exception.class)` fallback in `GlobalExceptionHandler`.
- **Impact**: `DataIntegrityViolationException`, `JpaSystemException`, and any uncaught error leak Spring's default error JSON (with stack hints / class names) to clients.
- **Workaround**: None.
- **Mitigation Plan**: Add a fallback handler returning a sanitised `ErrorResponse` DTO (500, generic message, traceId).
- **File**: `server/src/main/java/org/i19n/eventorch/shared/error/GlobalExceptionHandler.java`
- **Date**: 2026-05-14

---

- **Issue**: 🟠 Inconsistent error response shape — success uses `ApiResponse<T>` envelope, error handlers return ad-hoc `Map<String,Object>` with different keys per handler.
- **Impact**: Frontend cannot rely on a single error shape; contract drift; harder to evolve.
- **Workaround**: Client-side defensive parsing.
- **Mitigation Plan**: Define one `ErrorResponse` DTO (`status`, `code`, `message`, `errors[]`, `timestamp`, `traceId`); route every exception handler through it.
- **File**: `server/src/main/java/org/i19n/eventorch/shared/error/GlobalExceptionHandler.java`, `shared/config/ApiResponse.java`
- **Date**: 2026-05-14

---

- **Issue**: 🟠 Refresh tokens are never purged from the database. `RefreshTokenRepository.deleteByExpiresAtBefore` is defined but never called.
- **Impact**: `refresh_tokens` table grows unbounded → slower validation lookups, DB bloat, cache pressure.
- **Workaround**: Manual SQL purge.
- **Mitigation Plan**: Add a `@Scheduled` job (daily) that calls `deleteByExpiresAtBefore(now)`, or use `pg_cron`.
- **File**: `server/src/main/java/org/i19n/eventorch/modules/organization/infrastructure/RefreshTokenRepository.java:14`
- **Date**: 2026-05-14

---

- **Issue**: 🟠 Observability gap — no MDC for `tenantId` / `userId` / `requestId` / `correlationId` (header is configured but never written); no structured JSON logger; no business metrics (`@Timed` on critical paths, counters for auth failures, refresh rotations).
- **Impact**: Multi-tenant production debugging is effectively impossible; correlating a customer report to log lines requires guesswork.
- **Workaround**: None.
- **Mitigation Plan**: Add a logging filter that populates MDC from the authenticated principal + request header; switch logback to JSON encoder; annotate critical service methods with Micrometer `@Timed`/`@Counted`.
- **File**: `server/src/main/resources/application.yaml:67` (correlationId configured but unused), all services
- **Date**: 2026-05-14

---

- **Issue**: 🟠 Test coverage is near zero. Backend has 2 integration test files; frontend has none despite Vitest + Playwright being configured.
- **Impact**: AC-011 (>80% service-layer coverage) cannot be met; regressions ship undetected; CI's `pnpm test` is a no-op.
- **Workaround**: Manual QA.
- **Mitigation Plan**:
  - Backend: add `@DataJpaTest` repository tests, `@WebMvcTest` controller slices, Testcontainers Postgres for integration, explicit tenant-isolation contract tests, state-machine unit tests, cycle-detection edge-case tests.
  - Frontend: write Vitest unit tests for hooks/services, RTL component tests for forms, one Playwright happy-path (register → create event → add service → lock blueprint).
- **File**: `server/src/test/**`, `client/apps/eventorch-app/**`
- **Date**: 2026-05-14

---

- **Issue**: 🟠 Auth flow bypasses `HttpAdapter` — 6 raw `fetch()` calls across the auth module and `token-manager.ts`. Violates the patterns.md rule "Frontend API integration goes through service wrappers built on HttpAdapter".
- **Impact**: Token refresh has no retry/backoff (transient network blip → forced logout); error mapping inconsistent across auth endpoints; bypasses interceptors.
- **Workaround**: None.
- **Mitigation Plan**: Route all `/api/auth/*` calls through axios/HttpAdapter so interceptors, error mapping, and retry are uniform.
- **File**: `client/apps/eventorch-app/src/modules/auth/**`, `client/apps/eventorch-app/src/lib/http/token-manager.ts`
- **Date**: 2026-05-14

---

- **Issue**: 🟠 Full-app frontend lint fails because `apps/eventorch-app/app/api/auth/session/route.ts` has unused `cookies` and `verifyMeta` imports (already tracked above, 2026-05-13). Re-stating here because it blocks using `pnpm --filter eventorch lint` as a CI merge gate.
- **Impact**: Cannot enable full-app lint in CI.
- **Mitigation Plan**: Resolved on 2026-05-20 by removing dead imports and verifying `pnpm --filter eventorch lint`.
- **File**: `client/apps/eventorch-app/app/api/auth/session/route.ts`
- **Date**: 2026-05-14

---

- **Issue**: 🟡 No idempotency-key support on POST/PATCH endpoints.
- **Impact**: Network retry storms can duplicate events, services, or refresh-token rotations.
- **Mitigation Plan**: Accept an `Idempotency-Key` header on mutating endpoints; cache the response for N minutes keyed by (tenant, key, route).
- **Date**: 2026-05-14

---

- **Issue**: 🟡 Soft-delete policy is undefined — events/services are hard-deleted.
- **Impact**: No audit trail post-deletion; compliance gap for enterprise customers.
- **Mitigation Plan**: Add `deleted_at` columns + repository filters, or document hard-delete cutoff (e.g., 30-day archive before purge).
- **Date**: 2026-05-14

---

- **Issue**: 🟡 Latent N+1 risk — `EventService` uses Spring Data derived queries with no `@EntityGraph`.
- **Impact**: Fine today (no eager relations on Event), but Sprint B will join Service/Dependency/Schedule; list endpoints will degrade without prefetch hints.
- **Mitigation Plan**: Pre-emptively annotate list queries with `@EntityGraph(attributePaths = {...})` once relations land.
- **File**: `server/src/main/java/org/i19n/eventorch/modules/event/application/EventService.java:68-82`
- **Date**: 2026-05-14

---

- **Issue**: 🟡 API versioning convention undocumented — `/api/v1/...` hardcoded with no deprecation/sunset policy.
- **Mitigation Plan**: Document versioning policy (deprecation timeline, `Sunset` header, parallel-version strategy).
- **Date**: 2026-05-14

---

- **Issue**: 🟡 Raw `<img>` tags used instead of `next/image` in dashboard views.
- **Impact**: Larger bundles, worse LCP/CLS, no automatic responsive sizing.
- **Mitigation Plan**: Replace with `next/image`.
- **Date**: 2026-05-14

---

- **Issue**: 🟡 Typo in filename — `extablish-connection.ts` should be `establish-connection.ts`.
- **File**: `client/apps/eventorch-app/src/modules/auth/hooks/extablish-connection.ts`
- **Mitigation Plan**: Resolved on 2026-05-22 — renamed to `establish-connection.ts` and updated import in `use-auth-service.ts`.
- **Date**: 2026-05-14

---

- **Issue**: 🟡 TanStack Query invalidations are not prefix-scoped; a broad `invalidateQueries` after a single mutation can clear unrelated caches.
- **Mitigation Plan**: Add scoped-invalidation helpers keyed off the `queryKeyRegistry` hierarchy.
- **File**: `client/apps/eventorch-app/src/lib/http/use-service-query.ts:~100`
- **Date**: 2026-05-14

---

- **Issue**: 🟡 CSRF posture undocumented — CSRF is disabled (correct for stateless JWT + SameSite cookies) but the decision and required cookie flags are not recorded.
- **Mitigation Plan**: Document in `.ai/memory/decisions.md` as an ADR; verify every auth cookie sets `SameSite=Lax` (or `Strict`), `Secure`, `HttpOnly`.
- **Date**: 2026-05-14

---

- **Issue**: 🟡 `suppressHydrationWarning` at root layout — may be masking real RSC/CSR mismatches.
- **File**: `client/apps/eventorch-app/app/layout.tsx:~10`
- **Mitigation Plan**: Remove the suppression, fix any real mismatch (likely theme/locale init), re-add only at the specific element if unavoidable.
- **Date**: 2026-05-14

---

- **Issue**: 🔴 `dependencies` and `blueprint_review_items` tables missing `updated_at` column after V4 migration.
- **Impact**: Hibernate cannot SELECT or persist records in `dependencies` or `blueprint_review_items` — any endpoint touching those entities throws `InvalidDataAccessResourceUsageException` (500).
- **Root Cause**: V4 migration DROP+CREATEs both `dependencies` and `blueprint_review_items` tables without `updated_at` column, but `ServiceDependency` (via `TenantAwareEntity` → `BaseEntity`) and `BlueprintReviewItem` (via `BaseEntity`) both declare `@Column(name = "updated_at", nullable = false)`. Hibernate generates SQL that includes the column, PostgreSQL rejects it.
- **Fix**: Added `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()` to both CREATE TABLE statements in `V4__planning_services.sql`.
- **File**: `server/src/main/resources/db/migration/V4__planning_services.sql:86,109`
- **Date**: 2026-05-15
- **Note**: Initial fix modified V4 in-place, but that caused a Flyway checksum mismatch (see below). Fix moved to V5; V4 reverted to original.

---

- **Issue**: 🔴 Flyway checksum mismatch on V4 after in-place modification of already-applied migration.
- **Impact**: Application fails to start — Flyway validation rejects the modified V4 migration.
- **Root Cause**: V4 was modified in-place (added `updated_at` columns) after it had already been applied to the database. Flyway validates checksums on startup and rejects migrations whose content has changed.
- **Fix**: Reverted V4 to its original content. Moved the `updated_at` column additions to a new V5 migration using `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.
- **File**: `server/src/main/resources/db/migration/V5__add_missing_updated_at.sql`
- **Date**: 2026-05-15

---

- **Issue**: 🔴 Deleting a `Service` with any deliverables throws `DataIntegrityViolationException` (SQLState 23502 NOT NULL violation on `service_deliverables.service_id`).
- **Impact**: `DELETE /api/v1/events/{eventId}/services/{serviceId}` returns 500 whenever the service has one or more deliverables. Effectively makes service deletion unusable.
- **Root Cause**: Classic Hibernate unidirectional `@OneToMany @JoinColumn` + NOT NULL FK pitfall. `Service` declared `@OneToMany(cascade=ALL, orphanRemoval=true) @JoinColumn(name="service_id") List<ServiceDeliverable> deliverables`. On parent delete, Hibernate first issues `UPDATE service_deliverables SET service_id=NULL` to dissociate children before cascading the DELETE — that UPDATE violates the NOT NULL constraint and aborts the transaction.
- **Fix**: Removed the dead `@OneToMany` collection entirely from `Service` (it was never read — `ServiceController` always fetches deliverables via `serviceService.getDeliverables(id)`/repository). Also removed `replaceDeliverables(...)` (no call sites) and the no-op `saved.setDeliverables(...)` / `service.setDeliverables(...)` calls in `ServiceService.createService` and `updateService`. Kept the explicit `deliverableRepository.deleteByServiceId(serviceId)` in `deleteService` and the DB-level `ON DELETE CASCADE` (defence in depth).
- **File**: `server/src/main/java/org/i19n/eventorch/modules/event/domain/Service.java`, `server/src/main/java/org/i19n/eventorch/modules/event/application/ServiceService.java`
- **Date**: 2026-05-15

---

- **Issue**: 🔴 `StackOverflowError` on authenticated requests due to `AuthenticationManager` proxy recursion.
- **Impact**: All authenticated API endpoints crash with 500 `StackOverflowError` — application is completely unusable for authenticated requests.
- **Root Cause**: `SecurityConfiguration` declared `@Bean public AuthenticationManager authenticationManager(...)` returning `configuration.getAuthenticationManager()`. The bean was unused by any other component. Spring created a JDK dynamic proxy wrapping Spring Security's internal `AuthenticationManager`, and when `authenticate()` was called on the proxy, `JdkDynamicAopProxy.invoke()` resolved the bridge method and reflected back to the proxy in infinite recursion. In an OAuth2 resource server config, the `AuthenticationManager` is auto-configured — the explicit `@Bean` was redundant and harmful.
- **Fix**: Removed the unused `authenticationManager` `@Bean` method and its imports from `SecurityConfiguration.java`.
- **File**: `server/src/main/java/org/i19n/eventorch/shared/infrastructure/SecurityConfiguration.java:69-73`
- **Date**: 2026-05-15

---

- **Issue**: 🟡 Dead code removed across backend and frontend — dead exception class, empty scaffold modules, unused singleton export, accidental directory, empty frontend scaffolding directories, CI path references fixed.
- **Impact**: Smaller codebase, faster build, no CI failure from obsolete paths.
- **Mitigation Plan**: Removed `InvariantViolationException.java` and its `GlobalExceptionHandler` method (never thrown). Deleted empty scaffold modules (`actor`, `audit`, `notification`, `resource`, `task`) and `generated_tests` dir. Deleted frontend empty scaffolding (`stores/`, `kbar/`, `msw/`, auth unused view dirs) and accidental `{http,auth,websocket}/` directory. Removed unused `mockBlueprintService` singleton export. Fixed `query-keys.ts` stub to re-export from the real location. Fixed CI workflow paths from `server/eventorch` → `server` and `client/eventorch` → `client`.
- **Date**: 2026-05-22

---

- **Issue**: 🟡 Java files moved to proper package locations — `ApiResponse.java` from `shared.config` → `shared.dto`, `TenantContext.java` from `shared.config` → `shared.infrastructure`.
- **Impact**: Better adherence to layered architecture; config package now only contains actual `@Configuration` beans.
- **Mitigation Plan**: Moved both files and updated all 20 import references across controllers and services.
- **Date**: 2026-05-22

---

- **Issue**: 🟡 Graph page imports bypassed events module barrel — 3 page files imported `GraphView` directly from `_views/planning/graph-view`.
- **Impact**: Violated architecture rule "Only import from a feature's `index.ts` barrel".
- **Mitigation Plan**: Added `GraphView` to barrel export and updated all 3 imports.
- **Date**: 2026-05-22

---

## Backend Architecture Debt (ADR-013) — 2026-06-13

The following violations of the ADR-013 layer contract exist in the codebase and must be resolved in the backend cleanup pass.

- **Issue**: 🟠 `CorporateEventPlanController` is 1,047 lines — violates the 300-line controller limit.
  **Location**: `server/src/main/java/org/i19n/eventorch/modules/event/planning/interfaces/CorporateEventPlanController.java`
  **Fix**: Split into `EventImpactController` (impact preview / apply-changes / revert-changes) and keep a slimmed core controller for plan/workstream/service endpoints. Extract `ApplyEventChangesService` and `PreviewEventImpactService` as dedicated application services.

- **Issue**: 🟠 `PlanImpactAnalyzer` injects 4 repositories/services directly — violates the pure-engine rule for `extraction/` classes.
  **Location**: `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/PlanImpactAnalyzer.java`
  **Fix**: Remove all repository injections. Refactor to accept pre-loaded domain aggregates as method arguments. Move data-fetching to a new `PlanImpactService` application service that calls the analyzer.

- **Issue**: 🟠 `computeProjectedReadiness` inside `PlanImpactAnalyzer` uses an ad-hoc formula (-10 per HIGH service) that is disconnected from `ProgressCalculator`.
  **Location**: `PlanImpactAnalyzer.java` — `computeProjectedReadiness` method.
  **Fix**: Remove the ad-hoc formula. Simulate projected readiness by cloning affected services with `NEEDS_REVIEW` status and passing them through `ProgressCalculator.planProgress()` → `buildReadiness()`.

- **Issue**: 🟠 `applyChanges` and `revertChanges` business logic lives in the controller — service-status cascade, patch reversal loops.
  **Location**: `CorporateEventPlanController.java` lines ~760–850.
  **Fix**: Extract to `ApplyEventChangesService` and `RevertEventChangesService`. Controller handler becomes: parse → call service → return snapshot.
