# Continuation Prompt — Editable Planning Workspace (Slice A)

> Hand this entire file to another AI coding agent. It is self-contained.

You are continuing execution of an in-flight implementation plan in an existing
TypeScript/React + Java/Spring monorepo.

- **Repo:** `/home/kingsley/Documents/projects/Freelance/APP-001`
- **Branch:** `dev` (work has been committed directly to `dev`; stay on it)
- **Plan file:** `client/docs/superpowers/plans/2026-06-01-editable-planning-workspace.md`
- **Spec file:** `client/docs/superpowers/specs/2026-06-01-editable-planning-workspace-design.md`
- **Execution method:** Subagent-Driven Development (superpowers:subagent-driven-development).
  Per task: dispatch a fresh implementer subagent with full task text + curated context,
  then a spec-compliance reviewer, then a code-quality reviewer; fix on findings; commit.

## Hard-won conventions (DO NOT relearn these the hard way)

1. **Formatting authority is ESLint, NOT prettier.** The repo has **no prettier config**, so
   `npx prettier --write` applies WRONG defaults (converts single→double quotes) and corrupts files.
   NEVER run bare prettier. To format/check, run `pnpm --filter eventorch lint` (eslint).
2. **Quote style is per-file.** `service-edit-form.tsx`, `open-items-panel.tsx`, `use-corporate-plan.ts`
   use **single quotes**; `planning-graph.tsx` uses **double quotes**. Match the file you are editing.
3. **Commits require `git commit --no-verify`** — the husky commit-msg (commitlint) hook can't install
   in this environment. Conventional Commit messages. Pre-commit hooks (incl. formatting) are skipped by
   `--no-verify`, so format by hand to match the file.
4. **Never stage** `client/apps/eventorch-app/tsconfig.tsbuildinfo` or `client/pnpm-lock.yaml`
   (unless a deliberate lockfile change — which was already handled in commit `6ec16b7`).
5. **Backend builds:** `cd server && ./gradlew test`. Backend `GlobalExceptionHandler` maps
   "precondition not met" → **HTTP 422 + details** (not 409).
6. **Design rule (project memory, non-negotiable):** never roll custom chrome/palettes. Reuse shared
   `@eventorch/ui` / shadcn primitives (`Button`, `Input`, `Label`, `Sheet`, `Select`, etc.) + app design
   tokens (`text-ink-4`, `border-rule`, `bg-eo-card`, `bg-accent`, …). Confirm token classes exist before use.
7. **id-space hazard (project memory):** service↔workstream links cross UUID/slug/serviceCode spaces.
   A service's persisted `workstreamId` is a workstream **CODE**, so workstream `<select>` option values
   must be `workstream.code ?? workstream.id` (NOT `.id`). This was verified correct in Tasks 6 & 7.

## What is DONE (committed on `dev`, reviewed unless noted)

| Commit | Task | Status |
|---|---|---|
| (prior) `af27bf1` | T1–T3 backend: `DependencyGraphValidator`, `PlanReadinessEvaluator`, approve-gate (422) | done |
| `5cf73be` | **T4** open-items query key + 4 hooks (`useOpenPlanningIssues`, `useResolvePlanningIssueMutation`, `useDismissPlanningIssueMutation`, `useResolveMissingFieldMutation`) in `use-corporate-plan.ts` + `query-keys.ts` | spec ✅ + quality ✅ |
| `abe3dfc` | **T5** shared `ServiceEditForm` (+ tests). Exports `ServiceEditForm`, `ServiceEditValues`, `Priority` (local union — `priority` is `string` in `corporate-planning.ts`), `WorkstreamOption` | spec ✅ + quality ✅ |
| `6ec16b7` | chore: normalized `pnpm-lock.yaml` to pinned pnpm 10.4.1 format + added `@testing-library/react`/`jest-dom` app devDeps (first component-render tests in the app) | — |
| `0917b53` | **T6** edit-mode in Services-tab sheet (`services-dashboard.tsx`). Sources edit values from the RAW snapshot node (dashboard otherwise renders a projected shape); owner sent as `{...owner, ownerRole}` (backend replaces owner JSON wholesale) | spec ✅ + quality ✅ |
| `881b967` | **T7** edit-mode in graph node inspector (`planning-graph.tsx`). Raw node already in scope; mirrors T6 | spec ✅ + quality ✅ |
| `d2f5f41` | **T8** `OpenItemsPanel` (+ tests) wired into `plan-dashboard.tsx` via a connected `OpenItems` child (reads `eventId` from `useParams`, raw snapshot, Task 4 hooks). Mounted as "04 Open items" section after Plan checklist | committed; **NOT yet spec/quality reviewed**; **has an open concern (below)** |

Verification last seen green: `pnpm --filter eventorch typecheck` clean; `pnpm --filter eventorch lint`
shows ONLY 2 pre-existing `query-provider.tsx` `ReactQueryDevtools` unused-import warnings (acceptable —
they predate this work); `service-edit-form` (4 tests) and `open-items-panel` (4 tests) pass.

## ⚠️ OPEN CONCERN on T8 — resolve this FIRST

The `OpenItemsPanel` component is correctly generic and emits `onResolveIssue({ issueId, answer: { response: <text> } })`.
But the **backend** issue-resolution path does NOT read a `response` key:
- `PlanningIssuePatchGenerator` (all strategies) reads `answer.get("required")` (Boolean) and
  `answer.get("details")` (String). A `{ response: <text> }` payload is therefore interpreted as
  `required=false` → produces a `MARK_NOT_APPLICABLE` patch — wrong outcome.
- `AnswerSchemaValidator` validates against each issue's per-issue `answerSchemaJson` (keyed on
  `fields[].key`); if a schema requires a field, `{ response }` fails validation. If `answerSchemaJson`
  is null/blank, validation is skipped.

**Decision needed (ask the user if unsure):** either (a) remap in the `plan-dashboard.tsx` wiring layer so
the issue answer is built as `{ required: true, details: <text> }` (the keys the patch generator reads), or
(b) drive structured inputs from each issue's `answerSchemaJson`/`expectedAnswerType`. Option (a) is the
minimal slice-A fix; keep the `OpenItemsPanel` component contract unchanged (`{ response }`) and translate at
the wiring boundary. Add/adjust a test for whichever mapping you choose. Verify against
`server/.../PlanningIssuePatchGenerator*` and `AnswerSchemaValidator` and the resolve endpoint before coding.

Missing-field resolution in T8 is fine (no concern): maps `snapshot.missingFields` filtered to
`status === 'OPEN'` → `{ fieldPath, resolvedValue }` via `updateField`, which the backend handles correctly.

## What REMAINS

### First: review + fix T8
1. Run a **spec-compliance review** of commit `d2f5f41` (verify against plan Task 8: component contract, the
   `snapshot.missingFields` OPEN filter, the planning-issues query, mount location, reuse of Task 4 hooks,
   no scope creep). Then a **code-quality review**.
2. Resolve the issue-answer-key concern above (amend `d2f5f41` or add a follow-up commit). Re-run
   typecheck/lint/tests.

### Task 9 — Gated Approve control + approved-plan lock
File: `client/apps/eventorch-app/src/modules/events/_views/dashboards/plan-dashboard.tsx`
- Render an Approve button driven by `snapshot.definitionOfDone.canApprove`; disabled until the checklist is
  green; on click `useApprovePlanMutation().mutate(snapshot.overview.planId, { onError })`; show the 422
  message on failure; show "Plan approved." when `snapshot.overview.status === 'PLANNING_APPROVED'`.
- **Verify**: that `useApprovePlanMutation` exists (grep `use-corporate-plan.ts`) and its signature; that
  `snapshot.definitionOfDone.canApprove`, `snapshot.overview.planId`, `snapshot.overview.status` are the real
  frontend snapshot field names (the existing Plan Checklist render already reads these — confirm). Note: the
  dashboard renders via `DesignShell`'s projected `EventorchData`; you may need the same connected-child
  pattern T8 used to reach the raw snapshot + mutation. Match `plan-dashboard.tsx` quote style.
- Confirm the approved-plan read-only lock: T6/T7 already hide `[Edit]` when `PLANNING_APPROVED`; ensure the
  Open Items panel + Approve control also hide/empty for an approved plan. Gate on `approved` if not already.
- Commit: `feat(planning): gate the Approve action on the readiness checklist`.

### Task 10 — Full verification + state docs
1. `cd client && pnpm --filter eventorch test && pnpm --filter eventorch typecheck && pnpm --filter @eventorch/ui test`
2. `cd client && pnpm --filter eventorch lint` (only the 2 known `query-provider.tsx` warnings allowed)
3. `cd server && ./gradlew test` → BUILD SUCCESSFUL
4. Optional manual sanity (running app): edit a service in both the Services sheet and the graph inspector →
   persists + refreshes all views; resolve an open item → checklist updates; Approve disabled until checklist
   green and rejects with a 422 message if forced; approved plan is read-only.
5. Update `.ai/state/current-feature.md` and `.ai/state/loop-status.md` to record slice-A completion (follow
   the existing format). Commit: `chore: record editable planning workspace slice A completion`.

### Finish
After T10, use superpowers:finishing-a-development-branch to decide merge/PR/cleanup with the user.

## Reuse map (don't recreate these)
- `ServiceEditForm`, `ServiceEditValues`, `Priority`, `WorkstreamOption` → `_views/planning/service-edit-form.tsx`
- `OpenItemsPanel`, `OpenItem` → `_views/planning/open-items-panel.tsx`
- Hooks → `modules/events/hooks/use-corporate-plan.ts`
  (`useOpenPlanningIssues`, `useResolvePlanningIssueMutation`, `useDismissPlanningIssueMutation`,
  `useResolveMissingFieldMutation`, `useUpdateServiceRequirementMutation`,
  `usePlanningDashboardSnapshotByEvent`, and verify `useApprovePlanMutation`)
- Frontend planning types → `modules/events/types/corporate-planning.ts`
