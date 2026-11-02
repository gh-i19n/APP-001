# Repository Engineering Guide

## Product and architecture

- Read `README.md`, architecture documentation, ADRs, and package manifests before changing code.
- Preserve the repository's established boundaries and vocabulary. Record consequential changes as an ADR.
- Brief Understanding has one intake engine for every source, including Brief Builder output. Generated briefs must submit their saved exported document through ordinary receipt, reading, analysis, fact compilation and guarded publication. Authoring snapshots are audit evidence, never a second interpretation or publication path. See `docs/adr/ADR-033-unified-brief-understanding-intake.md`.
- Keep this file focused on durable repository facts. Put repeatable procedures in skills or scripts.

## Design system

- `DESIGN.md` is authoritative on visual decisions — colors, typography, layout, and icons.
- Icons are law: they live in `client/packages/icons/` and are consumed through `@eventorch/icons` (semantic exports or the typed `Icon` component). Every page and surface must use them; a screen with no icon representation is unfinished. Pair a text label with a registry icon, and never use emoji or an inline SVG in place of one.
- The full GitLab SVGs reference catalogue lives locally in `client/.illustration-library/gitlab-svgs/`, including `gallery.html` and the MIT licence. Keep raw downloads excluded through `.git/info/exclude`; adapt selected artwork into `client/packages/ui/src/illustrations/` with semantic theme colours and source attribution. Application code must consume those adapted components rather than import raw catalogue files.
- Illustration selection is mandatory design work. The imported components are a selected subset, not the full library. Before choosing artwork, inspect the full GitLab catalogue for the actual workflow and state. Reuse an imported illustration when it fits. When a better match exists in the catalogue, adapt it into the shared illustration directory and consume its package export. Never select unrelated artwork merely because it is already imported. Follow the illustration selection rule in `DESIGN.md`.
- Code outside `client/packages/ui/src/components/` must never import or render shadcn/Radix UI primitives. `client/packages/ui/src/primitives/` is an implementation layer used only by meaningful reusable compositions in `client/packages/ui/src/components/`; applications and other workspace packages consume those compositions through `@eventorch/ui/components/*`. Do not evade this boundary with aliases, re-exports, or pass-through wrappers. When no suitable composition exists, add a product-neutral composition to the shared UI package and migrate every consumer. Keep feature-specific workflow decisions in the owning feature. ESLint enforces the import boundary.
- Do not use horizontal rules or border lines as visual separators anywhere in the application. Separate content with spacing and hierarchy. Add a horizontal divider only when the user explicitly requests one.

## Working agreement

- Inspect branch and worktree state before editing. Preserve unrelated changes.
- Make the smallest coherent change that completes the requested outcome.
- Do not modify generated files, applied migrations, lockfiles, public contracts, deployment configuration, or secrets unless the task requires it.
- Enforce authorization on the server and validate data at trust boundaries.
- Do not Add or update tests for behavior, failures, permissions, and regressions until stated explictly by the developer.
- Use repository-native commands; do not substitute a different package manager or build system.

## Commands

Document exact supported commands here after inspecting the repository:

- Install:
- Frontend focused checks: `cd client && pnpm --filter <workspace-name> lint` and `pnpm --filter <workspace-name> typecheck`
- Frontend completion checks: `cd client && pnpm lint && pnpm typecheck && pnpm test && pnpm build`
- Backend focused checks:
- Backend completion checks:
- Run the application:
- Run end-to-end tests:

## Definition of done

- The requested behavior is implemented, including relevant failure and permission paths.
- Required tests, static analysis, and builds pass.
- User-facing changes are verified through the real journey when the application can run.
- Browser console and network failures are checked for frontend or integration work.
- The diff contains no unrelated changes and documentation is updated when needed.
- The final report distinguishes verified evidence, residual risk, and checks that could not run.
