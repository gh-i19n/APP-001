# Remove automated tests from the Eventorch applications

Status: Accepted · Issue: none · Author: repository owner · Date: 2026-12-16

## Problem

The owner wants all automated tests for the Eventorch applications removed.

## Outcome

The backend and frontend applications have no application test suites or test-only tooling. The AI-SDLC, CI-health, and evaluation checks remain in place.

## Affected users and systems

- Users: repository owner and developers working on Eventorch
- Applications: planner, client portal, supplier portal, shared UI package, and backend API
- Backend: Eventorch Spring Boot API

## Constraints

- Remove product application tests only; retain AI-SDLC, CI-health, and evaluation regression checks.
- Keep CI compilation, lint, type-check, and production-build checks.
- No personal data, external service, or runtime product behavior is added or changed.
- Preserve unrelated work already present in the checkout.

## Open questions

- None. Scope was clarified by the repository owner on 2026-12-16.

## Acceptance

Accepted by: repository owner
Accepted on: 2026-12-16
Evidence: explicit request to remove all application tests, followed by the scope selection “Product tests only; keep workflow checks.”
