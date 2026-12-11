# Eventorch engineering rules

The engineering standard for this repository, for people and agents alike.
`CLAUDE.md` adds the day-one commands and verification steps on top of it.
Keep this file focused on durable repository facts; put repeatable procedures
in skills or scripts.

## Authority and sources

Read these before changing code, in this order of authority:

1. This file and `CLAUDE.md`.
2. The detailed rules in `docs/rules/`: `standard.md` (every change),
   `backend.md` (Spring Boot, hexagonal/DDD layers) and `frontend.md`
   (Next.js, shared UI package, component and styling law).
3. `PRODUCT.md` and `DESIGN.md`. `DESIGN.md` is authoritative on visual
   decisions: colours, typography, layout, icons and illustrations.
4. Architecture decisions in `docs/adrs/` (and the frontend's own in
   `client/docs/architecture/decisions/`) and change records in
   `docs/changes/`.

## Product and architecture

- Eventorch is a multi-tenant platform for planning and running corporate
  events through one lifecycle: Concept → Coordination → Control →
  Culmination → Closeout. Every capability has one home stage and projects
  into the others; never build a second model of the same concept.
- Brief Understanding has one intake engine for every source, including
  Brief Builder output. Generated briefs must submit their saved exported
  document through ordinary receipt, reading, analysis, fact compilation and
  guarded publication. Authoring snapshots are audit evidence, never a second
  interpretation or publication path. See
  `docs/adrs/ADR-033-unified-brief-understanding-intake.md`.
- Backend: Java 21, Spring Boot, JPA, PostgreSQL, Flyway, Gradle, under
  `server/`. Each bounded context keeps `interfaces/` → `application/` →
  `domain/` → `infrastructure/` boundaries (see `docs/rules/backend.md`).
- Frontend: Next.js and TypeScript in a pnpm and Turborepo workspace under
  `client/`. Applications: `apps/eventorch-app` (`@eventorch/planner`,
  planners), `apps/portal` (`@eventorch/portal`, clients) and `apps/vendor`
  (`@eventorch/vendor`, suppliers). Application code is feature-owned:
  routes in `src/app/`, product capabilities in `src/features/<feature>/`,
  cross-cutting code in `src/shared/` and `src/infrastructure/`. Shared
  packages include `@eventorch/ui`, `@eventorch/icons`, `@eventorch/api` and
  `@eventorch/public-portals`.
- Record a decision that is hard to reverse, crosses modules, adds a
  dependency or vendor, or touches personal data as an ADR with
  `/ai-native-sdlc:write-adr`.

## Design system

- Icons are law: they live in `client/packages/icons/` and are consumed
  through `@eventorch/icons` (semantic exports or the typed `Icon`
  component). Every page and surface uses them; a screen with no icon
  representation is unfinished. Pair a text label with a registry icon, and
  never use an emoji or an inline SVG in place of one.
- The full GitLab SVGs reference catalogue lives locally in
  `client/.illustration-library/gitlab-svgs/`, including `gallery.html` and
  the MIT licence. Keep raw downloads excluded through `.git/info/exclude`;
  adapt selected artwork into `client/packages/ui/src/illustrations/` with
  semantic theme colours and source attribution. Application code consumes
  those adapted components, never raw catalogue files.
- Illustration selection is mandatory design work. The imported components
  are a selected subset, not the full library. Before choosing artwork,
  inspect the full GitLab catalogue for the actual workflow and state. Reuse
  an imported illustration when it fits; when a better match exists in the
  catalogue, adapt it into the shared illustration directory and consume its
  package export. Never select unrelated artwork merely because it is already
  imported. Follow the illustration selection rule in `DESIGN.md`.
- A notice, alert or empty state that carries an illustration does not also
  carry an icon; the illustration is its symbol.
- Code outside `client/packages/ui/src/components/` must never import or
  render shadcn/Radix UI primitives. `client/packages/ui/src/primitives/` is
  an implementation layer used only by meaningful reusable compositions in
  `client/packages/ui/src/components/`; applications and other workspace
  packages consume those compositions through `@eventorch/ui/components/*`
  (for example `ActionButton`, `InlineNotice`, `EmptyState`, `StatusPill`).
  Do not evade this boundary with aliases, re-exports or pass-through
  wrappers. When no suitable composition exists, add a product-neutral
  composition to the shared UI package and migrate every consumer. Keep
  feature-specific workflow decisions in the owning feature. ESLint enforces
  the import boundary.
- Do not use horizontal rules or border lines as visual separators anywhere
  in the application. Separate content with spacing and hierarchy. Add a
  horizontal divider only when the user explicitly requests one.

## How work flows

This repository follows a generic six-stage AI SDLC workflow, inspired by
Anthropic's [AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook),
using the `ai-native-sdlc` plugin enabled in `.claude/settings.json`
(ADR-039).

| Stage      | Produces                                                                   | Accepted by                  |
| ---------- | -------------------------------------------------------------------------- | ---------------------------- |
| 1 Plan     | `docs/changes/<issue>-<slug>/intent.md` (`write-intent`)                   | Product owner                |
| 2 Design   | `spec.md` with concerns listed (`write-spec`)                              | Lead developer               |
| 3 Build    | `plan.md` in plan mode (`write-plan`), then the code                       | The developer                |
| 4 Test     | Check results, screenshots, `verifier` and security review                 | Evidence in the pull request |
| 5 Deploy   | An owner-created pull request into `dev`; a release pull request to `main` | Repository owner             |
| 6 Maintain | Incident reviews in `docs/incidents/` (`review-incident`)                  | The developer on duty        |

- Small fixes (a typo, a one-file bug fix, a dependency update) start at
  stage 3 with no change record; the pull request explains them.
- Nothing is built without an accepted `plan.md`. If the work departs from
  it, update `plan.md` in the same commit.
- Pull requests target `dev`. `main` only takes `dev`, through a release pull
  request checked with `/ai-native-sdlc:prepare-release`.
- Agents never merge, never push to `main`, `dev` or `staging`, and never
  deploy to production.

## Tools and branches

- The same accepted intent, specification and plan apply to Claude and Codex.
  Human acceptance is recorded with its source and date; an assistant never
  supplies it. Resume accepted work without asking for the same gate again.
- Codex: read `.agents/skills/ai-sdlc/SKILL.md` and the current procedure.
  Claude: use the `ai-native-sdlc` plugin and these same repository rules.
- Integration branch: `dev`. Production branch: `main`. Protected branches:
  `main`, `dev`, `staging`. Feature branches use `codex/` for Codex and
  `claude/` for Claude.
- The repository owner creates, reviews and merges pull requests. Feature
  pull requests target `dev`; releases go from `dev` to `main` and include
  `prepare-release` evidence. The repository requires the normal `verify` and
  `Dependency review` checks; no automated PR-authoring or review gate is used.
- Assistants provide review evidence when asked, but never claim the owner's
  review or merge on the owner's behalf.
- New tests require explicit owner authorization. Keep missing cases in
  `docs/testing/awaiting-tests.md`; never weaken an existing check.
- Hook files are configuration, not proof of trust or execution. Follow
  `docs/engineering/ai-sdlc-workflow.md` and disclose unverified controls.
- PR publication belongs to the repository owner. An assistant may prepare
  the PR description and verification evidence for the owner to publish.

## Working agreement

- Inspect branch and worktree state before editing. Preserve unrelated
  changes.
- Make the smallest coherent change that completes the requested outcome.
- Do not modify generated files, applied migrations, lockfiles, public
  contracts, deployment configuration or secrets unless the task requires it.
  A schema change is always a new Flyway migration.
- Do not add or update tests for behaviour, failures, permissions or
  regressions until the developer explicitly asks; log the tests a change
  needs in `docs/testing/awaiting-tests.md` instead
  (`docs/rules/standard.md`, rule 4). Never weaken, skip or delete an
  existing test to make it pass.
- Use repository-native commands; do not substitute a different package
  manager or build system.
- Commit in reviewable units as `type(scope): summary`. The repository owner
  is the sole author: no assistant trailers or footers.

## Security and privacy

- Enforce authorisation on the server and validate data at every trust
  boundary.
- Never read, print or commit `.env` files, `application-local.yml`, private
  keys or credentials. Use `.env.example` for variable names.
- Never put tokens, credentials or personal data in URLs, logs or browser
  storage. A change that collects, shows, stores or sends personal data in a
  new way needs a data protection impact assessment decision (Nigeria Data
  Protection Act).

## Definition of done

- The accepted plan was followed, or updated where the work departed.
- The requested behaviour works, including failure and permission paths.
- The repository's checks pass (see `CLAUDE.md`), and the report lists what
  ran and what did not.
- User-facing changes were exercised through the real journey at desktop and
  mobile widths, with the browser console and network panel checked and a
  screenshot of each new or changed screen.
- The `verifier` agent passed, and the `security-reviewer` agent passed for
  changes touching authentication, permissions, uploads, external input,
  dependencies, workflows or personal data.
- The diff contains no unrelated changes, and documentation is updated.
