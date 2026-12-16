# Remove automated tests from the Eventorch applications specification

Status: Accepted · Intent: [intent.md](./intent.md) · Date: 2026-12-16

## Summary

Remove the backend and frontend automated application test suites, their dedicated test support, and their test execution commands. Keep repository workflow, CI-health, and evaluation tests in CI.

## Behaviour

1. Backend CI compiles the production Java application without running an application test task.
2. Frontend CI runs formatting, lint, type-check, and production build checks without running application tests.
3. The repository scripts job continues running AI-SDLC, CI-health, and evaluation regression tests.
4. Developer documentation lists the checks that remain available and does not advertise removed application test commands.

## Screens and states

Not applicable. This change does not alter application screens or user interactions.

## Data and API

Not applicable. No API or persisted data changes.

## Validation

Not applicable. No user input or runtime validation changes.

## Accessibility

Not applicable. No interface changes.

## Privacy, security and offline

No new data is collected, stored, shown, or sent. No privacy assessment update is needed.

## Out of scope

- Removing AI-SDLC, CI-health, or evaluation test suites.
- Changing product behavior, API contracts, or database migrations.
- Weakening or removing lint, type-check, compilation, formatting, build, or workflow checks.
- Creating or publishing a pull request, merging, or deploying. On 2026-12-16,
  the owner separately authorized committing the completed work and pushing
  its feature branch; this does not authorize a pull request or merge.

## Concerns

- Product behavior will no longer have automated regression coverage. CI can still establish that the applications compile, lint, type-check, and build, but it cannot establish that product workflows behave correctly. The owner selected removal of product tests while retaining workflow checks.

## Acceptance

Accepted by: repository owner
Accepted on: 2026-12-16
Evidence: explicit scope selection “Product tests only; keep workflow checks” in response to the scope question.

Additional delivery authorization: repository owner explicitly requested
“commit and sync all” on 2026-12-16, authorizing commit and feature-branch push.
