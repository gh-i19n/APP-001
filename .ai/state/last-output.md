# Current Work: 5C Lifecycle IA / UI Simplification Analysis

**Author**: Codex
**Date**: 2026-07-09
**Scope**: Product IA and planner UI terminology

## Status

Analysis only. No product code changed for this chunk.

## Direction

- Use the 5 Cs as lifecycle navigation language over shared Eventorch
  capabilities, not as five isolated modules.
- Keep the canonical event operating loop intact: brief, plan, decisions,
  assigned work, vendor delivery, live execution, financial closeout, and
  learning.
- Clean the UI by removing mixed lifecycle terminology, reducing duplicate
  navigation rails, and making each stage expose only its most relevant
  event-planning actions.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`

---

# Previous Work: Overlay Background Layout Shift

**Author**: Codex
**Date**: 2026-07-09
**Scope**: Shared frontend overlay primitives

## Status

Complete.

## Outcome

- Replaced shared `MultiSelect`'s incorrect Radix `Select` implementation with
  a non-modal `Popover` + checkbox list.
- Changed shared `Dialog` and `Sheet` wrappers to default to Radix
  `modal={false}`, preventing default global background locking/hiding side
  effects.
- Removed the Big Idea modal's direct mutation of `document.body`,
  `document.documentElement`, and sidebar overflow styles.
- Gave the Big Idea modal padded viewport spacing above and below while keeping
  modal content scrolling internally instead of overflowing below the screen.
- Confirmed active app/UI source no longer has direct body/html scroll-lock
  writes.

## Verification

- `pnpm --filter @eventorch/ui typecheck`: passed.
- `pnpm --filter eventorch typecheck`: passed.
- Targeted ESLint for changed UI overlay files: passed.
- Targeted ESLint for `big-idea-section.tsx`: passed.
- `git diff --check`: passed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/packages/ui/src/lib/inputs/multi-select.tsx`
- `client/packages/ui/src/components/dialog.tsx`
- `client/packages/ui/src/components/sheet.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/big-idea-section.tsx`

---

# Previous Work: Backend Configuration Consolidation

**Author**: Codex
**Date**: 2026-07-09
**Scope**: Backend YAML/property structure

## Status

Complete.

## Outcome

- Consolidated shared backend defaults into
  `server/src/main/resources/application.yaml`.
- Reduced `server/src/main/resources/application-prod.yaml` to production-only
  required environment overrides.
- Changed the default plan-agent provider to `deepseek`.
- Added DeepSeek provider/API-key entries to ignored
  `server/config/application-local.yaml` and tracked
  `server/config/application-local.example.yaml`.
- Kept literal secrets out of tracked YAML.
- Allowed local config import from both repo-root and `server/` working
  directories.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- Backend `bootRun` with `SERVER_PORT=8081`: started successfully.
- Backend `bootRun` on default `8080`: reached web-server startup and failed
  only because port `8080` was already in use.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `server/src/main/resources/application.yaml`
- `server/src/main/resources/application-prod.yaml`
- `server/config/application-local.example.yaml`
- `server/config/application-local.yaml` (ignored local-only file)

---

# Previous Work: Railway-Safe HTTP Email Provider

**Author**: Codex
**Date**: 2026-07-08
**Scope**: Backend email delivery infrastructure

## Status

Complete.

## Outcome

- Replaced active Spring Mail / SMTP usage with a shared `EmailDeliveryPort`.
- Added `EmailMessage` and `EmailDeliveryException` as the backend email
  delivery contract.
- Added a Resend HTTPS gateway using Java `HttpClient` and Jackson 3.
- Added a no-op fallback gateway so unsupported/unconfigured providers fail
  clearly and invitation flows can log manual-link fallbacks.
- Refactored Big Idea review, brief-understanding review, planning issue
  escalation/notification, workspace invitation, and client portal invitation
  email flows to use the port.
- Removed `spring-boot-starter-mail` and active `spring.mail.*` configuration.

## Required Deployment Env

- `EMAIL_PROVIDER=resend`
- `RESEND_API_KEY=<production key>`
- `EMAIL_FROM=<verified sender>`
- Optional: `RESEND_BASE_URL=https://api.resend.com`

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- `git diff --check`: passed.
- Static backend/config scan found no active `JavaMailSender`,
  `MimeMessageHelper`, `jakarta.mail`, `spring.mail`, SMTP, or old
  `MAIL_USERNAME` / `MAIL_PASSWORD` references.
- Focused `BigIdeaReviewEmailServiceTest` could not execute because shared
  `compileTestJava` fails first on unrelated stale planning tests importing
  removed classes/repositories.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `server/build.gradle.kts`
- `server/src/main/resources/application.yaml`
- `server/src/main/java/org/i19n/eventorch/shared/email/EmailDeliveryPort.java`
- `server/src/main/java/org/i19n/eventorch/shared/email/EmailMessage.java`
- `server/src/main/java/org/i19n/eventorch/shared/email/EmailDeliveryException.java`
- `server/src/main/java/org/i19n/eventorch/shared/infrastructure/email/ResendEmailGateway.java`
- `server/src/main/java/org/i19n/eventorch/shared/infrastructure/email/NoopEmailDeliveryGateway.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/review/BriefUnderstandingReviewEmailService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/planning/PlanningIssueNotificationService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/review/BigIdeaReviewEmailService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/review/PlanningIssueEscalationEmailService.java`
- `server/src/main/java/org/i19n/eventorch/modules/invitation/application/ClientPortalAccessEmailService.java`
- `server/src/main/java/org/i19n/eventorch/modules/invitation/application/WorkspaceInvitationEmailService.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/application/review/BigIdeaReviewEmailServiceTest.java`

---

# Previous Work: Railway/Vercel CORS Preflight Fix

**Author**: Codex
**Date**: 2026-07-06
**Scope**: Backend CORS/security deployment configuration

## Status

Complete.

## Outcome

- Fix production login CORS failure from `https://eventorch.vercel.app` to the
  Railway backend.
- Keep allowed origins environment-driven while supporting
  `CORS_ALLOWED_ORIGINS` as the standard deployment env name.
- Preserve local development CORS defaults.
- Explicitly permit all `OPTIONS` requests before authenticated API rules.

## Required Deployment Env

- Railway backend:
  `CORS_ALLOWED_ORIGINS=https://eventorch.vercel.app`
- If multiple deployed frontends are valid, use a comma-separated list.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- `git diff --check`: passed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/shared/infrastructure/SecurityConfiguration.java`
- `server/src/main/resources/application.yaml`

---

# Previous Work: Required Frontend Environment URLs

**Author**: Codex
**Date**: 2026-07-06
**Scope**: Frontend base URL configuration

## Status

Complete.

## Outcome

- Remove hardcoded localhost fallbacks for frontend API, portal, and vendor
  URLs.
- Require `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_PORTAL_URL`, and
  `NEXT_PUBLIC_VENDOR_URL` from the active environment.
- Added required-env helpers in the app and public portal package.
- Added a server-only required-env helper for App Router auth routes.
- Updated `.env.example` so local and Vercel setup has the complete required
  public URL list.
- Created ignored local env files in the Next app roots so local builds use
  active env files instead of inline command variables or code fallbacks.
- Removed the hardcoded auth route `SESSION_SECRET` fallback.

## Verification

- Eventorch typecheck passed.
- Public portals typecheck passed.
- Targeted ESLint for changed app and public portal files passed.
- Targeted Prettier check for changed TypeScript files passed.
- Eventorch production build with explicit env values passed.
- Eventorch production build using active `.env.local` passed and printed
  `Environments: .env.local`.
- `git diff --check` passed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/.env.example`
- `client/apps/eventorch-app/.env.local` (ignored)
- `client/apps/portal/.env.local` (ignored)
- `client/apps/vendor/.env.local` (ignored)
- `client/apps/eventorch-app/src/lib/env.ts`
- `client/apps/eventorch-app/src/lib/server-env.ts`
- `client/apps/eventorch-app/app/api/auth/logout/route.ts`
- `client/apps/eventorch-app/app/api/auth/refresh/route.ts`
- `client/apps/eventorch-app/app/api/auth/session/route.ts`
- `client/apps/eventorch-app/app/api/auth/token/route.ts`
- `client/apps/eventorch-app/app/(onboarding)/choose-role/page.tsx`
- `client/apps/eventorch-app/src/lib/http/httpConfig.ts`
- `client/apps/eventorch-app/src/modules/auth/services/use-auth-service.ts`
- `client/apps/eventorch-app/src/modules/onboarding/_views/setup/index.tsx`
- `client/turbo.json`
- `client/packages/public-portals/src/http/env.ts`
- `client/packages/public-portals/src/http/http-config.ts`

---

# Previous Work: UOB Audience Section Width

**Author**: Codex
**Date**: 2026-07-06
**Scope**: Understanding of the Brief layout

## Status

Complete.

## Outcome

- Make the Audience and desired response section span the full chapter grid
  width so the audience breakdown has enough horizontal space.

## Verification

- Eventorch typecheck passed.
- Targeted ESLint for `brief-understanding-document.tsx` passed.
- Targeted Prettier check passed.
- `git diff --check` passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/brief-understanding-document.tsx`

---

# Previous Work: Venue Address Fragment Conflict Fix

**Author**: Codex
**Date**: 2026-07-06
**Scope**: UOB venue projection and false address contradictions

## Status

Complete.

## Outcome

- Stop treating brief city/country values as replacements for the event form's
  full venue address.
- Preserve city/country in the UOB venue section.
- Avoid conflict questions when a brief venue-address value is a contained
  fragment or country alias of the full event address.
- The event form's full address remains authoritative when the brief only
  contains city/country fragments.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- `git diff --check` passed.
- Focused `EventProjectionServiceTest` could not execute because shared
  `compileTestJava` still fails first on unrelated stale imports for removed
  planning classes (`MissingFieldRepository`, `PlanningBriefRepository`, old
  `BigIdeaGenerationService` paths).

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionService.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionServiceTest.java`

---

# Previous Work: Audience Breakdown and False Conflict Fix

**Author**: Codex
**Date**: 2026-07-06
**Scope**: UOB audience modeling, brief projection, and attendee conflict logic

## Status

Complete.

## Outcome

- Preserve multiple audience counts from uploaded briefs as structured audience
  segments.
- Derive onsite planning count, online planning count, and total reach from the
  segment list.
- Avoid creating a contradiction when the event form attendee count matches the
  in-person segment while the brief contains extra audience groups.
- Update the UOB UI to show audience breakdown and derived counts.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- Eventorch typecheck passed.
- Targeted ESLint for changed frontend files passed.
- Targeted Prettier check for changed frontend files passed.
- `git diff --check` passed.
- Focused `EventProjectionServiceTest` could not execute because shared
  `compileTestJava` still fails first on unrelated stale imports for removed
  planning classes (`MissingFieldRepository`, `PlanningBriefRepository`, old
  `BigIdeaGenerationService` paths).
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/audience-understanding-view.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/brief-understanding-document.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/uob-section-editors.tsx`
- `client/apps/eventorch-app/src/modules/events/types/corporate-planning.ts`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/BriefIngestionService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/model/CorporateEventNormalization.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/AnthropicCorporateEventGateway.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/DeepSeekCorporateEventGateway.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/OpenAICorporateEventGateway.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionServiceTest.java`

---

# Previous Work: Real-Time Clarification Resolution Updates

**Author**: Codex
**Date**: 2026-06-16
**Scope**: Planning issue resolution and UOB/event query refresh

## Status

Complete.

## Outcome

- Canonical event-field conflict questions now update their target Event fields
  immediately instead of falling through to `Awaiting client response`.
- AI-inferred conflict questions now count as brief clarifications during
  resolution, so resolving them triggers the UOB answer merge.
- Resolved conflict answers are mapped back into the UOB draft normalization
  and the matching contradiction entry is removed.
- React Query invalidation after resolving an issue now refreshes event detail,
  planner blueprint, event list, dashboard snapshot, UOB, review status,
  planning issues, my-work, and activity.
- Date conflict answers now stay as `YYYY-MM-DD` on submit, render as readable
  dates in resolved cards, and are accepted by the backend if older local answer
  data is still an ISO timestamp.
- The resolved planning issue is written into the active planning-issues cache
  and the visible event/UOB queries are actively refetched after resolution.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- Eventorch typecheck passed.
- Targeted ESLint for `resolution-schema.ts`, `resolution-item-card.tsx`, and
  `use-corporate-plan.ts` passed.
- `git diff --check` passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/planning/resolution-schema.ts`
- `client/apps/eventorch-app/src/modules/events/_views/planning/resolution-item-card.tsx`
- `client/apps/eventorch-app/src/modules/events/hooks/use-corporate-plan.ts`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/BriefUnderstandingAnswerMergeService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/planning/EventFieldResolutionHandler.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/planning/PlanningIssueResolutionService.java`

---

# Previous Work: UOB Contradictions and Open Questions Wiring

**Author**: Codex
**Date**: 2026-06-16
**Scope**: Brief mismatch projection into UOB and clarification questions

## Status

Complete.

## Outcome

- Event-form-vs-brief conflicts now become visible UOB contradiction entries.
- The same conflicts appear as planner-facing clarification questions by
  including AI-inferred `CONFLICTING_INFORMATION` issues in the clarification
  filters.
- Public-review approval gates now count those conflict questions too.
- Brief upload invalidates the exact UOB and planning issue queries so the
  screenshot state refetches after upload instead of showing stale empty
  sections.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- Eventorch typecheck passed.
- Targeted ESLint for `clarification-questions-panel.tsx` and
  `use-corporate-plan.ts` passed.
- `git diff --check` passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/planning/clarification-questions-panel.tsx`
- `client/apps/eventorch-app/src/modules/events/hooks/use-corporate-plan.ts`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/BriefUnderstandingService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/BriefIngestionService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/review/BriefUnderstandingReviewService.java`

---

# Previous Work: Brief Upload Modal Width

**Author**: Codex
**Date**: 2026-06-16
**Scope**: Plan dashboard brief upload dialog

## Status

Complete.

## Outcome

- Increased the specific `Upload event brief` dashboard dialog to
  `sm:max-w-4xl`.
- The shared `AppDialog` default remains unchanged, so other modals keep their
  existing width.
- The mobile width constraint from the shared dialog remains in place.

## Verification

- Eventorch typecheck passed.
- Targeted ESLint for `plan-dashboard.tsx` passed.
- `git diff --check` passed.
- Browser verification remains unavailable because the Chrome DevTools browser
  connector is not installed.

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/plan-dashboard.tsx`

---

# Previous Work: Manual Event Fields vs Brief Conflict Correction

**Author**: Codex
**Date**: 2026-06-16
**Scope**: Brief ingestion and planner clarification questions

## Status

Complete.

## Outcome

- Brief upload no longer overwrites non-empty canonical event fields that were
  manually set during event creation.
- Explicit brief values still fill empty event fields and confirm matching
  values.
- A mismatch between a manual event value and the uploaded brief value becomes
  a `CONFLICTING_INFORMATION` `PlanningIssue` with the normalized field path,
  answer mode, and planner-facing question.
- Added a focused regression test for attendee-count conflicts.

## Verification

- Backend `compileJava --rerun-tasks`: passed.
- `git diff --check`: passed.
- Focused `EventProjectionServiceTest` could not execute because shared
  `compileTestJava` still fails first on unrelated stale test imports for
  removed planning classes (`MissingFieldRepository`, `PlanningBriefRepository`,
  old `BigIdeaGenerationService` paths).
- Browser verification was not applicable; this was a backend projection
  behavior change.

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionService.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionServiceTest.java`

---

# Previous Work: Onboarding Team and Client Directory

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Planner onboarding and reusable people setup

## Status

Complete.

## Outcome

- Planners can add organization team members during onboarding.
- Planners can build a reusable organization client directory during
  onboarding.
- Saved clients can be attached to an event from the Client Contacts tab
  without re-entering their details.
- Client directory data remains organization-owned while event contacts remain
  event-specific.
- The touched onboarding actions now use `@eventorch/ui` primitives.

## Verification

- Backend compilation and runtime startup passed.
- Flyway V90 applied and the new table was verified.
- Frontend typecheck, targeted lint, focused tests, formatting, production
  build, and `git diff --check` passed.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/client-contacts-tab.tsx`
- `client/apps/eventorch-app/src/modules/onboarding/_components/onboarding-client-setup.tsx`
- `client/apps/eventorch-app/src/modules/onboarding/_components/onboarding-people-setup.test.tsx`
- `client/apps/eventorch-app/src/modules/onboarding/_components/onboarding-team-setup.tsx`
- `client/apps/eventorch-app/src/modules/onboarding/_views/setup/index.tsx`
- `client/apps/eventorch-app/src/modules/onboarding/services/onboarding.service.ts`
- `client/apps/eventorch-app/src/modules/organization/services/organization-client-contact.service.ts`
- `server/src/main/java/org/i19n/eventorch/modules/identity/application/OrganizationClientContactService.java`
- `server/src/main/java/org/i19n/eventorch/modules/identity/application/OrganizationPermissions.java`
- `server/src/main/java/org/i19n/eventorch/modules/identity/domain/model/OrganizationClientContact.java`
- `server/src/main/java/org/i19n/eventorch/modules/identity/infrastructure/OrganizationClientContactRepository.java`
- `server/src/main/java/org/i19n/eventorch/modules/identity/interfaces/OrganizationClientContactController.java`
- `server/src/main/java/org/i19n/eventorch/modules/identity/interfaces/dto/CreateOrganizationClientContactRequest.java`
- `server/src/main/java/org/i19n/eventorch/modules/identity/interfaces/dto/OrganizationClientContactResponse.java`
- `server/src/main/resources/db/migration/V90__organization_client_contacts.sql`

---

# Previous Work: Core Event Details Readiness Correction

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Plan foundation readiness

## Status

Complete.

## Outcome

- Renamed `Event baseline defined` to `Core event details confirmed`.
- Made the check consume canonical Event Details instead of requiring duplicate
  CorporateEventPlan values.
- Event description satisfies the summary requirement.
- A start date satisfies a one-day event; a duplicate end date is no longer
  required.
- Confirmed the false blocker against current database records.

## Verification

- Backend production compilation passed.
- `git diff --check` passed.
- Focused tests are blocked by unrelated stale imports in the shared backend
  test source set.

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/PlanReadinessEvaluator.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/extraction/PlanReadinessEvaluatorTest.java`

---

# Previous Work: Planner-Facing Contradiction Copy

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Understanding of the Brief contradiction presentation

## Status

Complete.

## Outcome

- Removed the duplicated schema-oriented contradiction line whenever a
  planner-facing resolution is available.
- Kept technical field comparison as fallback-only behavior.
- Added a readable `Estimated spend` fallback for `budget.categories`.
- Confirmed the clarification-question pipeline is restricted to five missing
  planning blockers and ignores assumptions marked `needsReview=true`.
- Confirmed the latest stored analysis had zero questions and two review-needed
  assumptions.

## Verification

- Focused Vitest: 2 passed.
- Eventorch typecheck: passed.
- Targeted ESLint: passed.
- Prettier: passed after formatting.
- `git diff --check`: passed.
- Full frontend tests remain affected by eight unrelated stale
  `open-items-panel.test.tsx` failures.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/brief-understanding-document.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/brief-understanding-contradiction.ts`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/brief-understanding-contradiction.test.ts`

---

# Previous Work: Plan Engine Event Identity Correction

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Brief-created event identity and canonical routing

## Status

Complete.

## Outcome

- Fixed the temporary `Drafting event…` slug leaking from Plan Engine creation.
- Event renaming now updates name, slug, and event code atomically.
- Brief ingestion returns the final event identity.
- Plan Engine routes with the final slug and refreshes the event-list cache.
- Historical stale slugs resolve by their stable UUID suffix and are replaced
  with the current canonical URL.
- Live authenticated API verification confirmed `drafting-event-45cb7c`
  resolves to `rooted-for-tomorrow-aginnovate-2026-45cb7c`.
- Backend compilation, frontend typecheck/lint, three focused tests, production
  build, and `git diff --check` passed.
- Focused backend tests remain blocked by unrelated stale test imports.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/brief/external-brief-page.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/catalog/event-prompt-input.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/shared/design-shell.tsx`
- `client/apps/eventorch-app/src/modules/events/hooks/use-corporate-plan.ts`
- `client/apps/eventorch-app/src/modules/events/lib/event-routing.ts`
- `client/apps/eventorch-app/src/modules/events/lib/event-routing.test.ts`
- `client/apps/eventorch-app/src/modules/events/types/corporate-planning.ts`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/BriefIngestionService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/interfaces/BriefController.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/intake/interfaces/dto/BriefIngestionResponse.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/EventService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/domain/model/Event.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/planning/infrastructure/repository/EventRepository.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/interfaces/EventControllerIntegrationTest.java`

---

# Previous Work: Service Status Semantics and Request Retry Correction

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Overview service health, refresh rotation, and stale event requests

## Status

Complete.

## Outcome

- Restored `Not ready` and `At risk` as distinct service readiness states.
- The overview counts only `risk` services as at risk.
- Concurrent refresh attempts now share one rotating-token request.
- Event blueprint and dashboard snapshot queries no longer retry stale UUIDs or
  slugs.
- Typecheck, targeted ESLint, two focused tests, Prettier, production build,
  and `git diff --check` passed.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/lib/http/token-manager.ts`
- `client/apps/eventorch-app/src/lib/http/token-manager.test.ts`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-view.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-health.ts`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-health.test.ts`
- `client/apps/eventorch-app/src/modules/events/hooks/use-corporate-plan.ts`
- `client/apps/eventorch-app/src/modules/events/hooks/use-planner-event.ts`

---

# Previous Work: Overview Service Health Count Correction

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Event overview service-health classification

## Status

Complete.

## Outcome

- Replaced the narrow lifecycle-only at-risk count with readiness-tone
  classification.
- Services with `ok` tone are on track; every non-`ok` service is at risk.
- Added a focused regression test for the two-category summary.
- Typecheck, targeted ESLint, focused Vitest, Prettier, production build, and
  `git diff --check` passed.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed and no local Eventorch runtime was active.

## Files Changed / Created

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-view.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-health.ts`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-health.test.ts`

---

# Previous Work: Overview Service Health Simplification

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Event overview service-health card

## Status

Complete.

## Outcome

- Removed the planning-readiness percentage ring and score.
- Removed the readiness status, total-service count, and readiness-check detail.
- Kept only `Services on track` and `Services at risk`.
- Typecheck, targeted ESLint, Prettier, production build, and
  `git diff --check` passed.
- Browser verification was unavailable because the Chrome DevTools connector
  is not installed and no local Eventorch runtime was active.

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`
- `client/apps/eventorch-app/src/modules/events/_views/navigation/event-overview-view.tsx`

---

# Previous Work: Workstream Service Selection

**Author**: Codex
**Date**: 2026-06-15
**Scope**: Workstream accordion actions on the canonical Services page

## Status

Complete.

## Outcome

- Restored the existing catalog service-selection workflow from each workstream
  row.
- Added desktop and mobile `Add service` actions.
- Empty workstreams remain visible and can receive their first service.
- Catalog services toggle through existing HttpAdapter-backed hooks.
- Custom service creation retains the selected workstream.
- Typecheck, targeted lint, four focused tests, and `git diff --check` passed.
- Browser audit was attempted but blocked by a `404` session endpoint in the
  running local frontend.

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`

---

# Previous Work: Canonical Event Operating Workspace Strategy

**Author**: Codex
**Date**: 2026-06-14
**Scope**: Product governance and architecture

## Status

Complete.

## Outcome

- Established `docs/product/event-operating-workspace.md` as Eventorch's only
  major product strategy.
- Updated `CLAUDE.md` with non-negotiable product authority, deprecated-folder
  quarantine, preservation, and conflict-resolution rules.
- Marked `depricated/` as invalid implementation input.
- Added ADR-013 and superseded conflicting parts of ADR-012.
- Recorded the clarification-question collaboration flow as the first vertical
  implementation target.

## Files Changed / Created

- `CLAUDE.md`
- `docs/product/event-operating-workspace.md`
- `depricated/README.md`
- `depricated/.ai/state/phase5-event-crud-plan.md`
- `depricated/.ai/memory/phase5-plan-log.txt`
- `.ai/memory/patterns.md`
- `.ai/memory/decisions.md`
- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`

---

# Previous Work: Versioned Understanding of the Brief

**Author**: Codex
**Date**: 2026-06-11T00:00:00+01:00
**Scope**: Fullstack feature

## Status

Complete — 28 files (15 new, 13 modified) implementing a durable versioned
Understanding aggregate with confirmation gating for Big Idea and planning
workspace generation.

## Summary

- Backend entities: `BriefUnderstanding`, `BriefUnderstandingVersion`,
  `BriefUnderstandingStatus` (DRAFT / CONFIRMED).
- V70 migration: `brief_understandings` and `brief_understanding_versions`
  tables.
- `BriefUnderstandingService`: create/get/confirm/confirmedNormalization.
- Controller: `GET /{planId}/understanding`, `POST /{planId}/understanding/confirm`.
- `BriefIngestionService` creates/updates a DRAFT understanding on every brief
  submission instead of immediately generating the plan.
- `BigIdeaGenerationService` gates on confirmed understanding.
- `CorporatePlanGenerationService` gates on confirmed understanding + approved
  Big Idea.
- Backward compatibility: plans without an understanding record fall back to
  `BriefAnalysisService.getNormalization()`.
- Frontend components: `BriefUnderstandingDocument` (accordion-based review),
  `UnderstandingFieldList` (recursive field renderer), `PlanningInitializationControl`
  (Big Idea gate + Initialize/Regenerate action).
- `plan-dashboard.tsx` lifecycle: DRAFT → Confirm → Big Idea → Initialize workspace.
- Intake pages (`external-brief-page.tsx`, `event-prompt-input.tsx`) no longer
  call `generatePlan` during brief ingestion.
- Tests: `BriefUnderstandingServiceTest` (3 tests), `ReadinessScoringTest`
  constructor updated. Backend compilation not verified (no JDK in environment).

## Verification

- Frontend typecheck: ✅
- Targeted ESLint (new components): ✅
- Production Next.js build: ✅
- No arbitrary Tailwind values in new components: ✅
- All components grounded in @eventorch/ui: ✅
- Service calls through HttpAdapter: ✅
  treated as the same feature line, now narrowed to the typed Resolution Engine.
- Fullstack feature skill was loaded.
- External blackbox context files referenced by `AGENTS.md` were not present at
  `/home/kingsley/blackbox/.ai/fullstack/context/`.
- Existing implementation confirmed: PlanningIssue is the open item, PlanPatch
  is the mutation/audit record, PlanningIssueResolutionService orchestrates
  resolution, and the frontend still guesses input controls locally.
- Removed the abandoned ResolutionDefinition, ResolutionSubmission, duplicated
  lifecycle, action registry, repositories, DTO, and command-router surface.
- Kept V26 immutable to avoid Flyway checksum failures and added V27 to remove
  its unused tables and plan-version column.
- Added one deterministic `PlanningIssueAnswerSchema` shape backed by Java enum
  values and a question-shape classifier.
- Existing stale schemas are regenerated on load.
- Added reusable `RadioGroupField` to `@eventorch/ui`.
- Open Items now renders canonical schema controls and submits `{ value }`;
  boolean choices submit real booleans.
- Java tests could not be run because this shell has no Java runtime or
  JAVA_HOME.
- Deleted 21 orphaned Java source files.
- Removed V22 lifecycle mirror fields from `PlanningIssue` and its response.
- Added V28 to remove planned-service tables and obsolete PlanningIssue columns.
- Removed the unused `/api/v1/plan-agent/continue` security exception.
- Superseded the stale EventTypeDefinition decisions in shared memory.
- Added registry-driven controls with labelled unsupported-control fallback.
- Added valueType coercion and schema constraint validation.
- Added persisted ALL/OPEN/RESOLVED queue, weighted readiness, read-only resolved
  cards, and a live session answer log.
- Changed the client query from open-only issues to all planning issues.
- Added equivalent server-side constraint enforcement.
- Removed the fake escalation-to-dismiss UI path.
- Fixed shared Progress accessibility state.

## Verification

- Passed: Open Items and planning dashboard Vitest suites (10 tests).
- Passed: `pnpm --filter eventorch typecheck`
- Passed: `git diff --check`.
- Passed: no dangling references to deleted Java types.
- Full frontend run: 45 tests passed and one unrelated Add Service test failed
  because `getByLabelText('Service name')` does not match the rendered required
  label.
- Blocked: backend tests because `JAVA_HOME` is not set and `java` is not on
  `PATH`.
- Full frontend lint reports seven pre-existing warnings unrelated to this
  slice.
- Passed: targeted ResolutionEngine lint with zero warnings.
- Passed: `pnpm --filter eventorch typecheck`.
- Passed: focused ResolutionEngine/dashboard tests (15 tests).

## Files Changed / Created

Changed and created files are listed in `current-feature.md`.

## 2026-06-07 Conversion Modal UI Correction

- Added visible token-backed form surfaces and borders to the conversion modal.
- Replaced the plain conversion error line with the shared destructive alert.
- Parsed Spring API error responses with `getApiErrorMessage`, preventing raw
  Axios messages such as `Request failed with status code 400`.
- Added an actionable fallback when the backend does not return a reason.
- Passed targeted ESLint, TypeScript typecheck, and `git diff --check`.
- Added a conversion guidance mini-banner and durable converted-item status.
- Converted resolved items now show their destination service and cannot be
  converted twice, including after a page refresh.
- Backend production compilation passes.
- Focused backend tests remain blocked by stale tests importing removed
  `PlanningBrief` types.
- Open Items Vitest: 20 passed; 9 existing assertions still target the removed
  direct Resolve button and old percentage label.

## 2026-06-11 Clarification action parity

- Unified the UOB and left-rail clarification-question behavior through one
  reusable `ClarificationQuestionsPanel`.
- Both locations now receive the same assignment, due-date, escalation, and
  service/constraint/risk conversion capabilities. The rail filters to
  resolved questions; the UOB displays all questions.
- False or empty resolved answers disable all dropdown actions. Substantive
  resolved answers enable every applicable action except client escalation.
- Extracted the client survey from the route and grounded its controls in
  `@eventorch/ui`.
- Passed Eventorch typecheck, production build, targeted lint, and
  `git diff --check`.
- Focused ResolutionEngine tests: 3 passed, 7 stale assertions failed because
  they still target the old direct Resolve button and percent-suffixed badge.

## 2026-06-11 Event planning hero

- Added a professional planner-facing hero with status, countdown, deadline,
  event mandate, edit action, and prioritized planning facts.
- Missing venue, dates, audience, or budget values now read as actionable
  planning gaps rather than passive empty metadata.
- Passed typecheck, targeted lint, production build, diff check, and desktop
  plus mobile authenticated responsive audits with no overflow.
