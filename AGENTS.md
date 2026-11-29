# Eventorch engineering rules

The engineering standard for this repository, for people and agents alike.
`CLAUDE.md` adds the day-one commands and verification steps on top of it.

## Authority and sources

Read these before changing code, in this order of authority:

1. This file and `CLAUDE.md`.
2. The detailed rules in `docs/rules/`: `standard.md` (every change),
   `backend.md` (Spring Boot, hexagonal/DDD layers) and `frontend.md`
   (Next.js, shared UI package, component and styling law).
3. `PRODUCT.md` and `DESIGN.md`. `DESIGN.md` is authoritative on visual
   decisions: colours, typography, layout and icons.
4. Architecture decisions in `docs/adrs/` and change records in
   `docs/changes/`.

## Product and architecture

- Eventorch is a multi-tenant platform for planning and running corporate
  events through one lifecycle: Concept → Coordination → Control →
  Culmination → Closeout. Every capability has one home stage and projects
  into the others; never build a second model of the same concept.
- Backend: Java 21, Spring Boot, JPA, PostgreSQL, Flyway, Gradle, under
  `server/`. Each bounded context keeps `interfaces/` → `application/` →
  `domain/` → `infrastructure/` boundaries (see `docs/rules/backend.md`).
- Frontend: Next.js and TypeScript in a pnpm and Turborepo workspace under
  `client/`: `apps/eventorch-app` (planners), `apps/portal` (clients),
  `apps/vendor` (vendors) and the shared `packages/ui`.
- Record a decision that is hard to reverse, crosses modules, adds a
  dependency or vendor, or touches personal data as an ADR with
  `/healthalyst-sdlc:write-adr`.

## Design system

- Icons are law: they live in `client/packages/ui/src/lib/icons/` and render
  through the `Icon` component (`@eventorch/ui/lib/icons/icon`). Every page
  and surface uses them; a screen with no icon representation is unfinished.
  Pair a text label with a registry icon, and never use an emoji or an inline
  SVG in place of one.
- Buttons are `MainButton`; notices, empty states, page headers and alerts
  use their single-component wrappers from `packages/ui`. Never assemble
  compound primitives in feature code (`docs/rules/frontend.md`).

## How work flows

This repository follows the HealthAlyst
[software development lifecycle](https://github.com/Healthalyst-Africa/.github/blob/main/engineering/software-development-lifecycle.md),
using the `healthalyst-sdlc` plugin enabled in `.claude/settings.json`.

| Stage    | Produces                                                   | Accepted by                  |
| -------- | ---------------------------------------------------------- | ---------------------------- |
| 1 Plan   | `docs/changes/<issue>-<slug>/intent.md` (`write-intent`)   | Product owner                |
| 2 Design | `spec.md` with concerns listed (`write-spec`)              | Lead developer               |
| 3 Build  | `plan.md` in plan mode (`write-plan`), then the code       | The developer                |
| 4 Test   | Check results, screenshots, `verifier` and security review | Evidence in the pull request |
| 5 Deploy | A pull request into `dev`; a release pull request to `main` | A code owner                 |
| 6 Maintain | Incident reviews in `docs/incidents/` (`review-incident`) | The developer on duty        |

- Small fixes (a typo, a one-file bug fix, a dependency update) start at
  stage 3 with no change record; the pull request explains them.
- Nothing is built without an accepted `plan.md`. If the work departs from
  it, update `plan.md` in the same commit.
- Pull requests target `dev`. `main` only takes `dev`, through a release pull
  request checked with `/healthalyst-sdlc:prepare-release`.
- Agents never merge, never push to `main`, `dev` or `staging`, and never
  deploy to production.

## Working agreement

- Inspect branch and worktree state before editing. Preserve unrelated
  changes.
- Make the smallest coherent change that completes the requested outcome.
- Do not modify generated files, applied migrations, lockfiles, public
  contracts, deployment configuration or secrets unless the task requires it.
  A schema change is always a new Flyway migration.
- Do not add or update tests for behaviour, failures, permissions or
  regressions until the developer explicitly asks; log the tests a change
  needs instead (`docs/rules/standard.md`, rule 4). Never weaken, skip or
  delete an existing test to make it pass.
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
