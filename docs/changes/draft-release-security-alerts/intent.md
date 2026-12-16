# Close the security findings before release

Status: Accepted · Issue: none · Author: repository owner · Date: 2026-12-16

## Problem

The proposed `dev` to `main` release is blocked by open high and critical
security alerts. I want the vulnerabilities fixed instead of dismissing the
alerts to make the counts disappear.

## Outcome

Fix the vulnerable application code and dependency versions represented by
the current CodeQL and Dependabot findings. Preserve product behavior, verify
the fixes, and leave no finding dismissed without evidence that it is
inaccurate.

## Affected users and systems

- Users: Eventorch planners, clients and suppliers
- Applications: Eventorch planner, portal and vendor applications
- Backend: Eventorch API and its security-sensitive logging and authorization

## Constraints

- Work from current `dev` in a `codex/` feature branch; the repository owner
  controls publication, review, merge and release.
- The accepted product-test removal remains in force. Do not restore or add
  product application tests; retain existing workflow checks and record
  uncovered security regressions in `docs/testing/awaiting-tests.md`.
- The scope removes personal data from logs and adds no data flow. The owner
  decided no DPIA update is required for this change.
- Brief export increments a stored quota despite using `GET`; change only that
  operation to `POST` and update its existing in-repository caller. Keep its
  path, query parameters and response.
- Do not mass-dismiss alerts or claim remote alert closure until GitHub
  rescans the released default branch.

## Open questions

- None for the approved remediation scope. Any new major-version behavior or
  product/API change discovered during implementation must be recorded and
  brought back to the owner before proceeding.

## Acceptance

Accepted by: repository owner
Accepted on: 2026-12-16
Evidence: Owner approved the security specification and plan in this
conversation, selected “Fix vulnerabilities,” and accepted the remediation
scope before implementation.
