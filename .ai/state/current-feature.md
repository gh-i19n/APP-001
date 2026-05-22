# Current Feature Context

**Feature Name**: Planning phase polish — overview status and completion gaps
**Status**: In Progress
**Started**: 2026-05-21T09:44:57+01:00
**Completed**:

## Goal

Close the visible planning experience gaps before moving to the next Plan Engine backend phase.
The first blocking item is the planning overview status UI, which currently does not present the
100% readiness and lock-ready state clearly enough for planners.

## Scope

- Inspect the planning overview screen and current snapshot-driven status components.
- Redesign the planning overview status/lock-readiness area with clearer planner-facing hierarchy.
- Keep the UI backed by existing Planning Snapshot fields and existing mutations/routes.
- Identify the remaining planning-phase gaps as a concrete backlog before the next backend phase.
- Define the Plan Engine completion experience across generation, readiness, lock, and coordination handoff.
- Add budget-spill handling so total planned service budget cannot silently exceed the event planning budget.
- Add the first low/no-cost AI-assisted Plan Engine slice using DeepSeek only when configured.
- Make the Plan Engine the public first-run experience for authenticated or unauthenticated planners.
- Run frontend typecheck/lint and diff hygiene checks.

## Acceptance Criteria

- [x] Planning overview status UI clearly explains readiness, blockers, and lock state.
- [x] Lock plan action appears in a planner-appropriate location with clear supporting context.
- [x] Existing Planning Snapshot data remains the source of truth; no frontend-only readiness logic drift.
- [x] Remaining planning-phase gaps are listed before moving to the next Plan Engine phase.
- [x] Planner sees a clear completion/handoff state after the generated plan is ready or locked.
- [x] Planning Snapshot exposes planned service total, budget variance, and over-budget state.
- [x] Over-budget service plans block lock readiness and show a planner-facing action.
- [x] Public Plan Engine agent endpoint can continue a planning conversation without authentication.
- [x] Plan Engine agent keeps deterministic parsing/recommendations as the baseline source of truth.
- [x] DeepSeek integration is optional and falls back to deterministic behavior when not configured.
- [x] Root app route opens the Plan Engine intake instead of redirecting to login.
- [x] Backend default startup registers a deterministic `PlanningAgentGateway`.
- [x] Public Plan Agent endpoint returns clean deterministic intake fields for the first-run UI.
- [x] Local DeepSeek YAML config is loaded without relying on `.env`.
- [x] Local secret YAML is ignored by git.
- [x] App frontend checks pass; workspace UI package has unrelated validation blockers recorded below.
- [ ] Final handoff lists changed and created files.
- [x] State files are checkpointed.

## Outcome

In progress. First AI-assisted Plan Engine intake slice completed on 2026-05-21T19:53:45+01:00.

- Replaced the compact planning overview status metrics with a dedicated Planning Status panel.
- Moved lock-plan decision context into the overview using Planning Snapshot lock readiness.
- Wired overview locking through `useLockPlanningSnapshotMutation`, matching the graph lock path.
- Replaced the old lock screen with a Planning Snapshot-driven handoff screen.
- Changed sidebar and blueprint review lock actions to route through `/planning/lock` instead of
  directly changing event status through the older event-status mutation.
- Fixed the sidebar Lock plan route to use the actual route `eventId`, not the display blueprint id.
- Added a planner cockpit guide that makes the workflow explicit: assumptions, generation,
  readiness, and lock handoff.
- Reordered the overview so page context comes first, followed by cockpit guide, status,
  generation/next action, expectations, and checklist.
- Updated the Plan Engine generator copy and framing so it reads as the assumptions/generation
  step inside the cockpit flow.
- Adjusted the planning overview to a grid/brick layout to reduce vertical scrolling.
- Updated the cockpit step tiles to use the dark expectation-card treatment while keeping the
  parent cockpit card in the normal page theme.
- Reworked the overview grid breakpoints and shrink behavior after browser feedback showed
  sidebar panels overflowing.
- Kept the cockpit parent in the normal page theme and constrained the dark treatment to the
  step tiles.
- Reduced forced multi-column layouts inside sidebar panels so step tiles, expectation metrics,
  checklist actions, and status metrics wrap cleanly.
- Added a Plan Engine completion panel that gives planners a single handoff state across
  assumptions, generated plan, readiness, and locked coordination handoff.
- Started budget-spill edge-case pass on 2026-05-21T15:19:14+01:00.
- Added Planning Snapshot budget status with planning budget, total planned service budget,
  remaining budget, over-budget amount, and over-budget flag.
- Added critical Planning Snapshot warnings for missing planning budget and planned services
  exceeding the planning budget.
- Budget critical warnings now flow into lock readiness, so over-budget plans cannot lock.
- Frontend planning overview now shows the over-budget amount and routes budget actions to
  `/planning/budget`.
- Added a public Plan Agent endpoint at `POST /api/v1/plan-agent/continue`.
- Added deterministic extraction for budget, attendee count, event type, location, date, and
  plan complexity so the engine can still run with no AI cost.
- Added template-backed service recommendations from the existing Plan Template Catalog.
- Added optional DeepSeek chat-completions integration through an OpenAI-compatible gateway using
  `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL`, and `DEEPSEEK_MODEL`.
- Added a no-op AI gateway fallback for default deterministic operation.
- Replaced the root `/` redirect with a public conversational Plan Engine intake UI.
- The first-run UI now shows conversation history, working brief, missing fields, budget notes,
  next questions, and recommended services before account creation.
- Fixed backend startup failure where `PlanAgentService` could not find a `PlanningAgentGateway`
  bean under the default deterministic AI provider.
- Replaced the scanned-component `@ConditionalOnMissingBean` fallback with an explicit
  `eventorch.plan-agent.ai.provider=deterministic` condition using `matchIfMissing`.
- Retried backend startup and `POST /api/v1/plan-agent/continue`; the endpoint responded
  successfully with deterministic recommendations.
- Tightened deterministic location extraction after the retry exposed `Lagos with a budget of`
  as an incorrect location parse.
- Added a local/prod YAML split for Plan Agent AI config.
- `application.yaml` now imports ignored local config from `server/config/application-local.yaml`
  for both repo-root and `server/` working directories.
- Added committed `application-prod.yaml` for production env-driven secrets.
- Added git ignore rules for local Spring secret YAML files.
- Removed a real-looking DeepSeek key from tracked `application.yaml` after local debugging showed
  the ignored local YAML was still blank. Tracked config now uses `DEEPSEEK_API_KEY`, while local
  secrets belong only in ignored `server/config/application-local.yaml`.
- Fixed a DeepSeek response parsing bug where list-valued AI fields such as `budgetNotes` could
  arrive as `""` and fail Jackson record binding.
- DeepSeek insight parsing now normalizes supported fields from a JSON tree before creating the
  `PlanningAgentInsight`, so blank scalar values become empty lists and single strings become
  one-item lists where appropriate.
- Improved the public Plan Agent chat so each agent response can show follow-up questions,
  budget notes, and a compact service preview inline instead of forcing planners to watch the
  sidebar.
- Plan Agent chat now keeps the sidebar as a summary while treating the conversation as the
  primary workflow surface.
- Refined inline Plan Agent questions so follow-up questions render as static guidance, while
  click-to-fill behavior remains reserved for suggestions such as starter prompts and sidebar
  prompt suggestions.
- Fixed the public Plan Agent chat layout so the page shell is viewport-height, message history
  is the only chat scroll region, the prompt composer stays fixed, and the desktop sidebar has
  its own scroll region.

## Remaining Planning-Phase Gaps

- Provider request/device wiring remains a planning-completion blocker: planners must be able to
  send provider requests and have providers receive/respond through a provider-facing device flow.
- Low/no-cost AI integration is started, not complete: the intake agent exists, but authenticated
  plan materialization, custom-service editing, event creation handoff, usage limits, and AI
  observability still need completion.
- Planning overview still needs a full workflow pass across generator, expectations, checklist,
  next action, graph, and service tables so it behaves like one planner cockpit.
- Browser QA should verify the 100% Corporate Product Launch flow across overview, graph, lock,
  and coordination entry.
- Browser QA should verify the unauthenticated `/` Plan Engine intake against a running backend.

## Verification

- `pnpm --dir client/apps/eventorch-app typecheck` — passed.
- `pnpm --dir client/apps/eventorch-app lint` — passed.
- `./gradlew clean compileJava` from `server/` — passed.
- `./gradlew test --tests org.i19n.eventorch.EventorchApplicationTests` from `server/` — passed.
- `./gradlew test --tests org.i19n.eventorch.EventorchApplicationTests --tests org.i19n.eventorch.modules.event.interfaces.PlanEngineControllerIntegrationTest.shouldContinuePublicPlanAgentIntake` from `server/` — passed.
- `./gradlew bootRun` from `server/` — started successfully on port 8080 with the default
  profile, then was stopped after startup verification.
- `curl -fsS -X POST http://localhost:8080/api/v1/plan-agent/continue ...` — passed and returned
  `eventType=PRODUCT_LAUNCH`, `location=Lagos`, `attendeeCount=350`, `planningBudget=8000000`,
  `readyForPlan=true`, and `aiProvider=deterministic`.
- `./gradlew compileJava` from `server/` — passed after local/prod YAML split.
- `./gradlew bootRun --args=--server.port=18080` from `server/` — local config loaded and app
  started successfully on port 18080; process was stopped after verification.
- `curl -fsS -X POST http://localhost:18080/api/v1/plan-agent/continue ...` — passed and returned
  `aiProvider=deepseek` from the ignored local YAML. It logged that the API key is not configured
  because no real key was provided.
- `pnpm --filter eventorch typecheck` — blocked by existing `@eventorch/ui` unresolved
  `@workspace/ui/...` imports and implicit `any` errors before the app patch failed.
- `pnpm --filter eventorch lint` — app lint passed, workspace run blocked by existing
  `@eventorch/ui/src/lib/select-dropdown/combo-box.tsx` unused `triggerClassName` warning.
- `git diff --check` — passed.
- `rg -n "sk-|api-key|EVENTORCH_PLAN_AGENT_AI_PROVIDER|DEEPSEEK_API_KEY" ...` — passed with no
  hardcoded `sk-` key found in the checked config paths.
- `./gradlew test --tests org.i19n.eventorch.modules.event.infrastructure.DeepSeekPlanningAgentGatewayTest`
  from `server/` — passed.
- `git diff --check` — passed after the DeepSeek parser fix.
- `pnpm --dir client/apps/eventorch-app typecheck` — passed after inline Plan Agent chat updates.
- `pnpm --dir client/apps/eventorch-app lint` — passed after inline Plan Agent chat updates.
- `git diff --check` — passed after inline Plan Agent chat updates.
- `pnpm --dir client/apps/eventorch-app typecheck` — passed after static inline question update.
- `pnpm --dir client/apps/eventorch-app lint` — passed after static inline question update.
- `pnpm --dir client/apps/eventorch-app typecheck` — passed after fixed prompt composer layout.
- `pnpm --dir client/apps/eventorch-app lint` — passed after fixed prompt composer layout.
- `git diff --check` — passed after fixed prompt composer layout.

## Files Created

- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-completion-panel.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-cockpit-guide.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-status-panel.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/plan-agent-chat-message.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/plan-agent-intake.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/plan-agent-chat-message.tsx`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/PlanAgentDraft.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/PlanAgentRecommendation.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/PlanAgentResponse.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/PlanAgentService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/PlanningAgentGateway.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/infrastructure/DeepSeekPlanningAgentGateway.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/infrastructure/NoopPlanningAgentGateway.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/PlanAgentController.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/dto/ContinuePlanAgentRequest.java`
- `server/src/main/resources/application-prod.yaml`
- `server/src/test/java/org/i19n/eventorch/modules/event/infrastructure/DeepSeekPlanningAgentGatewayTest.java`

## Files Changed

- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `.ai/state/loop-status.md`
- `client/apps/eventorch-app/src/modules/events/_views/planning/blueprint-review.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/event-type-expectations.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/lock-blueprint.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/plan-engine-generator.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-overview.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-setup-checklist.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-status-panel.tsx`
- `client/apps/eventorch-app/app/page.tsx`
- `client/apps/eventorch-app/src/modules/events/hooks/use-plan-engine.ts`
- `client/apps/eventorch-app/src/modules/events/index.ts`
- `client/apps/eventorch-app/src/modules/events/services/plan-engine.service.ts`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/EventTypeDefinition.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/PlanAgentService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/infrastructure/DeepSeekPlanningAgentGateway.java`
- `server/src/main/java/org/i19n/eventorch/shared/infrastructure/SecurityConfiguration.java`
- `server/src/main/resources/application.yaml`
- `server/src/main/java/org/i19n/eventorch/modules/event/infrastructure/NoopPlanningAgentGateway.java`
- `server/src/test/java/org/i19n/eventorch/EventorchApplicationTests.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/interfaces/PlanEngineControllerIntegrationTest.java`
- `.gitignore`
- `client/apps/eventorch-app/src/modules/events/types/planning-snapshot.ts`
- `client/apps/eventorch-app/src/modules/events/components/event-sidebar-content.tsx`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/snapshot/PlanningSnapshotService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/snapshot/PlanningSnapshotView.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/dto/PlanningSnapshotResponse.java`
