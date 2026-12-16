# Remove application test suites verification

Date: 2026-12-16 · Branch: `codex/remove-product-application-tests`

## Outcome

All 48 backend and 22 frontend product application test files and their
dedicated test configuration, support package, commands, and test-only
dependencies were removed. Repository AI-SDLC, CI-health, delivery-metrics,
and evaluation tests remain active in the CI scripts job. The required
`verify` job still waits for the backend, frontend, and scripts jobs.

The application test inventory under `server/` and `client/` returned no
matching test source, test directory, or application test configuration. The
repository scripts inventory lists six retained `*.test.mjs` files.

## Checks run

- `cd server && ./gradlew compileJava` — **passed** (`BUILD SUCCESSFUL`).
- `pnpm --dir client install --frozen-lockfile` — **passed**; the lockfile was
  current.
- `pnpm --dir client lint` — **passed** (11 tasks).
- `pnpm --dir client typecheck` — **passed** (11 tasks).
- `pnpm --dir client build` — **passed** (3 tasks).
- `node --test scripts/ci-health/detect-drift.test.mjs scripts/delivery-metrics/measure-delivery.test.mjs evals/evaluation.test.mjs scripts/ai-sdlc/*.test.mjs`
  — **65 passed, 0 failed**.
- `node scripts/ai-sdlc/check-changed-format.mjs` — **passed**.
- `git diff --check` — **passed**.
- `node scripts/ai-sdlc/check-change.mjs --record docs/changes/draft-remove-product-tests --stage build`
  — **passed** before implementation, confirming the accepted plan was in
  place.

## Review

- Fresh verifier review: **passed**. It confirmed the scope, retained checks,
  updated comments, and final formatting.
- Security review: **passed with no blocking findings**. It confirmed CI
  permissions and required checks remain in place and no secrets or personal
  data changes were introduced.
- Browser check: not applicable; no product UI or runtime behavior changed.
- Product behavior regression checks: not run because the owner requested
  their removal. Product workflows no longer have automated application-test
  coverage; compile, lint, type-check, and build checks do not prove behavior.

## Scope notes

No product runtime behavior, API, database, or screen was changed. Stale
comments in the Dockerfile and three compatibility constructors were corrected
to avoid claiming that deleted tests run or are used.

The owner authorized committing and pushing the feature branch on 2026-12-16.
The application-test removal is committed as `8c19d093`; the separate
line-ending normalization for `server/gradlew.bat` is `176333cd`. The feature
branch was pushed to `origin/codex/remove-product-application-tests`, and the
local and remote feature refs matched at final readback. No PR, merge, or
deployment was created.

At final readback before this verification update, local `main` and `dev` each
matched their remote refs. The feature branch was four commits behind and
seven commits ahead of `origin/dev`; its history was not rebased because
conflicts appeared in older AI-SDLC verification and workflow documents. This
verification update adds one commit. The feature branch has not been merged
with current `dev`.
