# Contribution Guide

This is the human-facing companion to `CLAUDE.md`/`AGENTS.md` at the repo root, which are the actual binding engineering rules (originally written for AI coding agents, but they apply equally to human contributors — read them first).

## Before you start

1. Read `CLAUDE.md`. It is the highest-authority instruction file in the repo and covers layering rules, component architecture, and styling discipline that this guide only summarizes.
2. Read [`docs/product/event-lifecycle-workspace.md`](../../product/event-lifecycle-workspace.md) — the canonical product model (the 5C lifecycle). Every feature decision should be traceable to it.
3. Never treat anything under `depricated/` as guidance, a pattern to copy, or a source of truth. It's quarantined, superseded material kept only for historical reference.

## Local setup

See the root [`README.md`](../../../README.md) for environment setup (Postgres via `compose.yaml`, backend via Gradle, frontend via pnpm/Turbo, or the whole stack via `docker compose up --build`).

## Backend contribution rules

- **Layering is enforced, not advisory.** `interfaces/` → `application/` → `domain/` → `infrastructure/`. A controller handler over 15 lines or a controller file over 300 lines is a hard flag — extract to an application service. See [`../architecture/backend-architecture.md`](../architecture/backend-architecture.md).
- **Subsystem components** (anything named `*Analyzer`/`*Calculator`/`*Evaluator`/`*Validator`/`*Generator`/`*Normalizer`/`*Registry`/`*Handler`/`*Resolver`) must be stateless `@Component`s taking pre-loaded aggregates as arguments — never inject a repository into one.
- **Never edit an applied Flyway migration.** Add a new versioned migration instead, even for a one-line fix — see `V109` in [`../engineering-stories.md`](../engineering-stories.md) for the house convention.
- Jackson 3 (`tools.jackson.databind.json.JsonMapper`) only — never the FasterXML 2 `ObjectMapper`.
- `@TransactionalEventListener` methods require `@Transactional(propagation = REQUIRES_NEW)`.

## Frontend contribution rules

- **All UI composes from `@eventorch/ui`.** Check `client/packages/ui/src/components` and `.../lib` before writing any new UI component. Feature modules may only wire domain data to these primitives, not reinvent base UI.
- **No raw style values.** Route everything through design tokens / token-backed Tailwind utilities — no `text-[10px]`-style arbitrary values.
- **Service calls go through `HttpAdapter`-backed service wrappers.** Never raw `fetch()` in pages or components — see [`../architecture/frontend-architecture.md`](../architecture/frontend-architecture.md) for the service → hook → query-key pipeline to follow.
- Don't add frontend packages without explicit approval.
- Separate components into their own files unless under 20 lines and non-reusable.

## Testing expectations

- Backend: Mockito-based unit tests are the norm for services, engines, and handlers (mirror the package structure under `server/src/test/java/...`). A handful of `@SpringBootTest`/`MockMvc` integration tests exist for end-to-end flows.
- Frontend: Vitest + Testing Library, co-located in `__tests__/` folders next to the code under test — not a separate top-level test tree.
- CI is currently disabled (`.github/workflows/ci.yml` is fully commented out) — see [`../recommendations.md`](../recommendations.md). Run backend and frontend test suites locally before opening a PR until CI is restored.

## Memory & state discipline

If you're working with an AI coding agent on this repo, consult `.ai/memory/patterns.md`, `.ai/memory/decisions.md`, and `.ai/memory/known-issues.md` before starting, and update `.ai/state/` after every meaningful work chunk. These files are internal engineering journals, not public documentation — the [`../decisions/`](../decisions/) directory in this folder is the curated, human-facing extract of the ADR log.

## Pull requests

See [`../git-workflow.md`](../git-workflow.md) for branch naming, commit structure, and PR description conventions recommended for this project.
