# Current Feature Context

**Feature Name**: Client redesign from `docs/design-example`
**Status**: Complete
**Started**: 2026-05-25T16:02:22+01:00
**Reference**: User asked for a complete client-side refactor to exactly match `docs/design-example`.

## Scope

- Use `docs/design-example` as the exact design strategy, visual system, color system, and layout direction.
- Make the brief page the external root page at `/`.
- Completely replace the dashboard layout with the new design system/layout.
- Update auth pages to the same new look and feel.
- Preserve `/events` unchanged.
- Preserve the service graph view unchanged.

## Non-Negotiables

- Do not change the `/events` page.
- Do not change the service graph view.
- Do not add frontend packages without explicit approval.
- Reuse `packages/ui` and token-backed styling patterns.

## Acceptance Criteria

- [x] Design guide inspected and mapped to current client routes/components.
- [x] Root `/` renders the brief/external page using the new design language.
- [x] Dashboard shell/layout is replaced with the new design language.
- [x] Login/register pages use the new design language.
- [x] `/events` page remains functionally and visually untouched.
- [x] Service graph view remains untouched.
- [x] Typecheck, lint, build, and diff checks pass.

## Planning Assessment — 2026-05-25T16:11:25+01:00

**Verdict**: The redesign does not yet meet the feature DoD. Phase 1 discovery has
enough evidence to continue, but the implemented client work is only partial.

**Observed Implementation**

- `docs/design-example` contains the target spine navigation, external brief
  upload/review screen, plan document view, services table/drawer, programme,
  dependencies, risks, and warm paper/brass color system.
- Current `/` still renders `HomePageView`, the old AI prompt landing page.
- Current dashboard routes still render existing views through `EventWorkspaceShell`
  and the old `DashboardShell` sidebar.
- `/events` route still renders `EventListView` and has not been edited.
- Service graph routes still render `GraphView` and have not been edited.
- `app/globals.css` now contains a scoped `.eventorch-design` token/class start,
  but those classes are not consumed by any route yet and do not cover the full
  design guide surface.

**Required Next Work**

- Build the new external root brief page from the design guide.
- Build the new dashboard shell/top spine and route-level screens.
- Wire dashboard routes to the new layout while excluding `/events` and graph
  routes from the refactor.
- Complete responsive scoped CSS for all guide surfaces.
- Verify with typecheck, lint, build, and diff checks.

## Data Constraint Update — 2026-05-25T16:27:15+01:00

- User clarified that `docs/design-example` must only guide layout/look and feel.
- Do not hardcode the example event/content data into the implementation.
- Dashboard screens must render from real server planning snapshot data and show
  loading, empty, or error states where no event snapshot is available.

## Scope Update — 2026-05-25T16:42:57+01:00

- User asked to change the look and feel of the auth pages too.
- Auth behavior, service calls, and validation should remain unchanged.
- Apply the same warm paper/brass Eventorch visual system to login/register.

## Completion — 2026-05-25T16:46:43+01:00

**Outcome**: Complete.

- `/` now renders the new external brief intake page using the Eventorch visual
  system and existing brief/event/plan mutations.
- Dashboard planning, services, programme, dependencies, and risks routes now
  render through the new top-spine design shell.
- Dashboard content is derived from the server planning snapshot; the
  design-example content is not hardcoded.
- Login and register use the same warm paper/brass auth layout while preserving
  existing auth services, validation, and submit behavior.
- `/events` and the service graph routes/components were not modified.

**Verification**

- `pnpm --filter eventorch typecheck` passed.
- `pnpm --filter eventorch lint` passed.
- `pnpm --filter eventorch build` passed.
- `pnpm --filter eventorch test` passed with no test files found.
- `git diff --check` passed.
- Browser smoke checks passed for `/`, `/login`, and `/register` on the existing
  dev server at `http://localhost:3003`.

## Dark Auth Correction — 2026-05-25T16:57:18+01:00

**Outcome**: Complete.

- User flagged that auth is on dark mode but the redesign was forcing light
  Eventorch surfaces.
- Added `.dark .eventorch-design` token overrides and auth/inverse surface
  variables so login/register inherit the active dark theme.
- Kept the correction scoped to `app/globals.css`; auth behavior, `/events`, and
  service graph files remain untouched.
- Restarted the dev server at `http://localhost:3003`.

**Verification**

- `pnpm --dir client/apps/eventorch-app exec tsc --noEmit` passed.
- `pnpm --dir client/apps/eventorch-app exec eslint . --max-warnings=0` passed.
- `pnpm --dir client/apps/eventorch-app build` passed outside the sandbox after
  Turbopack required worker/IPC permissions.
- `git diff --check` passed.
- Browser smoke verified `/login` and `/register` with `.dark` applied:
  Eventorch root, auth story, auth card, and inputs compute to dark token colors.
- Repo-level `pnpm --filter eventorch typecheck` and lint currently fail in
  unrelated `client/packages/ui` files, not in `client/apps/eventorch-app`.
