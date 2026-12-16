# Remove automated tests from the Eventorch applications plan

Status: Accepted · Specification: [spec.md](./spec.md) · Date: 2026-12-16

## Files that change

| File or path                                                                                                                                                                                                                                                                                                                          | Change                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `server/src/test/`                                                                                                                                                                                                                                                                                                                    | Delete the 48 backend Java test files and the test-only resource configuration.                                                       |
| `server/build.gradle.kts`                                                                                                                                                                                                                                                                                                             | Remove test-only dependencies and JUnit configuration.                                                                                |
| `.github/workflows/ci.yml`                                                                                                                                                                                                                                                                                                            | Run backend compilation and frontend lint, type-check, and build; preserve the repository scripts test job and required `verify` job. |
| `client/apps/eventorch-app/src/features/**/tests/`, `client/apps/eventorch-app/src/infrastructure/http/__tests__/`, `client/packages/ui/src/components/**/__tests__/`                                                                                                                                                                 | Delete the 22 frontend product test files.                                                                                            |
| `client/apps/{eventorch-app,portal,vendor}/vitest.config.ts`, `client/packages/ui/vitest.config.ts`, `client/apps/eventorch-app/src/types/vitest-matchers.d.ts`                                                                                                                                                                       | Delete application test configuration and test-only types.                                                                            |
| `client/packages/test-utils/`                                                                                                                                                                                                                                                                                                         | Delete the frontend test-support package after removing all consumers.                                                                |
| `client/apps/{eventorch-app,portal,vendor}/package.json`, `client/packages/ui/package.json`, `client/packages/eslint-config/package.json`                                                                                                                                                                                             | Remove product test commands, test-only dependencies, and test-specific lint dependencies.                                            |
| `client/packages/eslint-config/next.js`                                                                                                                                                                                                                                                                                               | Remove Vitest and Testing Library rules that only apply to deleted test files.                                                        |
| `client/package.json`, `client/turbo.json`, `client/pnpm-lock.yaml`                                                                                                                                                                                                                                                                   | Remove workspace test commands/tasks and regenerate the dependency lockfile.                                                          |
| `CLAUDE.md`, `client/README.md`, `client/docs/code-organization.md`, `docs/testing/awaiting-tests.md`                                                                                                                                                                                                                                 | Update active instructions and records to reflect the removed product tests and retained workflow checks.                             |
| `server/src/main/java/org/i19n/eventorch/shared/config/ClockConfiguration.java`, `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/collaboration/EventCollaborationService.java`                                                                                                                            | Remove comments that describe test-only use, keeping runtime code unchanged.                                                          |
| `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/DeliveryPackageCommandService.java`, `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/PackageCommercialService.java`, `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/PackageDeliveryService.java` | Reword compatibility-constructor comments that cite deleted tests; keep the constructors and runtime behavior unchanged.              |
| `server/Dockerfile`                                                                                                                                                                                                                                                                                                                   | Correct the build comment that says backend tests ran in CI; keep the image build command unchanged.                                  |
| `docs/changes/draft-remove-product-tests/`                                                                                                                                                                                                                                                                                            | Record the accepted intent, specification, and this plan.                                                                             |

## Order of work

1. Remove backend product test sources/resources and test-only Gradle dependencies; change backend CI to `./gradlew compileJava`. Proof: Gradle production compilation succeeds, and no backend test sources or test dependencies remain.
2. Remove the 22 frontend product test files, Vitest configurations, test utilities, test scripts/tasks, test-only dependencies, and ESLint test rules. Regenerate the pnpm lockfile. Proof: frozen dependency installation, frontend lint, type-check, and production build succeed; no product test source/config/script remains.
3. Update active contributor/testing documentation and remove stale production-code and image-build comments about tests. Proof: `rg` finds no current application test commands/support claims or comments claiming backend tests ran in CI; `git diff --check` passes. Historical reports remain as historical evidence.
4. Run the retained repository-script checks and inspect the final diff. Proof: the AI-SDLC/CI-health/evaluation test command passes, the CI workflow still requires `verify`, and only the intended files changed.

## Risks

- Product behavior regressions will no longer be caught by automated application tests. The retained compile, lint, type-check, build, and workflow checks do not validate product workflows.
- Removing test packages and dependencies can expose stale imports or lockfile drift; the frontend install and full static/build checks detect those issues.
- The riskiest step is deleting shared frontend test support and its dependency graph. The plan first removes all test consumers and then verifies the complete frontend workspace.

## Rejected alternatives

- Keep the product tests and only remove failing suites — rejected because the owner explicitly requested removal of all product application tests.
- Remove the repository workflow, CI-health, and evaluation tests — rejected because the owner explicitly chose to keep workflow checks.

## Proof

- `cd server && ./gradlew compileJava`
- `pnpm --dir client install --frozen-lockfile`
- `pnpm --dir client lint && pnpm --dir client typecheck && pnpm --dir client build`
- `node --test scripts/ci-health/detect-drift.test.mjs scripts/delivery-metrics/measure-delivery.test.mjs evals/evaluation.test.mjs scripts/ai-sdlc/*.test.mjs`
- `git diff --check` and a source/config inventory proving that application tests are absent while workflow tests remain.

## Acceptance

Accepted by: repository owner
Accepted on: 2026-12-16
Evidence: explicit approval of the plan in this conversation.

Additional delivery authorization: repository owner explicitly requested
“commit and sync all” on 2026-12-16, authorizing commit and feature-branch push.
