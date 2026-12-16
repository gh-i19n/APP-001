# Security alert remediation plan

Status: Accepted · Specification: [spec.md](./spec.md) · Date: 2026-12-16

## Files that change

| File or path                                                                                                                                                                                                | Change                                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server/src/main/java/org/i19n/eventorch/shared/infrastructure/SecurityConfiguration.java`                                                                                                                  | Document the stateless CSRF boundary and reject bearer tokens in query parameters.                                                                              |
| `server/src/main/java/org/i19n/eventorch/modules/briefauthoring/interfaces/BriefDraftController.java`, `client/apps/eventorch-app/src/features/brief-builder/services/brief-builder.service.ts`             | Change export from `GET` to `POST` because it increments an export quota; preserve the path, parameters, response and capability check.                         |
| `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/EventPermissions.java`                                                                                                          | Document the fail-closed guard and disposition the reported bypass only if source review confirms it is a false positive; do not change authorization behavior. |
| `server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/{Anthropic,DeepSeek,OpenAI,OpenRouter}CorporateEventGateway.java`                                                              | Remove user-controlled log injection paths.                                                                                                                     |
| `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CorporatePlanGenerationService.java`                                                                                            | Remove user-controlled log injection paths.                                                                                                                     |
| `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/PlanImpactAnalyzer.java`                                                                                             | Remove user-controlled log injection paths.                                                                                                                     |
| `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/{ApprovalRequestEmailService.java}`                                                                                             | Stop logging sensitive message data.                                                                                                                            |
| `server/src/main/java/org/i19n/eventorch/modules/invitation/{application/ClientPortalAccessEmailService.java,application/WorkspaceInvitationEmailService.java,infrastructure/LoggingMessagingGateway.java}` | Stop logging sensitive message data.                                                                                                                            |
| `client/scripts/responsive-audit.mjs`                                                                                                                                                                       | Use safe, private per-run output creation and prevent symlink/overwrite hazards.                                                                                |
| `client/apps/eventorch-app/src/infrastructure/realtime/{use-event-stream.ts,use-user-notification-stream.ts}`                                                                                               | Remove bearer tokens from EventSource query strings.                                                                                                            |
| `client/apps/eventorch-app/src/infrastructure/server/sse-proxy.ts`, `client/apps/eventorch-app/src/app/api/{notifications/stream/route.ts,events/[eventId]/collaboration/stream/route.ts}`                  | Proxy both streams same-origin using the existing HttpOnly session cookie and backend Authorization header.                                                     |
| `client/apps/*/package.json`, `client/packages/*/package.json`, `client/package.json`, `client/pnpm-lock.yaml`                                                                                              | Update only the direct and transitive npm dependencies needed to clear the verified findings.                                                                   |
| `docs/testing/awaiting-tests.md`                                                                                                                                                                            | Record security regression coverage that cannot be added while product tests remain removed by owner decision.                                                  |
| `docs/changes/draft-release-security-alerts/{intent,spec,plan,verification}.md`                                                                                                                             | Preserve accepted scope, implementation plan and verification evidence.                                                                                         |

## Plan refinement

The source inventory and product-design files were initially updated, but
Prettier reflowed several large legacy tables unrelated to the security fix.
Those source-document edits were removed after review; the accepted change
record remains the durable evidence of the logging behavior change.

The independent security review then traced the accepted log-privacy rule into
adjacent email delivery, brief answer-merge and responsive-audit output paths.
The remediation now removes recipient addresses, subjects, event labels,
question text, extracted values, provider response bodies, and DOM report
content from logs and process output. Responsive-audit failures report only
fixed diagnostics or an HTTP status. Private report files remain available in
the mode-0700 per-run directory.

This follow-up includes `ResendEmailGateway`, `PackageWorkflowNotificationService`,
`BriefUnderstandingReviewEmailService`, `PlanningIssueEscalationEmailService`,
`BigIdeaReviewEmailService`, `PlanningIssueNotificationService`,
`PasswordRecoveryService`, `BigIdeaReviewService`, `EventProjectionService`,
`BriefUnderstandingAnswerMergeService`, `BudgetEstimateService`, and
`BriefIngestionService`. The scan also covered budget and Big Idea
serialization, event exports, issue-answer validation and patch application,
and the shared exception handler; their logs now keep only fixed diagnostics,
exception classes or HTTP status codes.

## Order of work

1. Trace the reported authorization and CSRF findings through their callers,
   filters, BFF routes and permission decisions. Change the quota-mutating
   export to `POST`; retain the stateless API and document evidence for any
   false-positive disposition. Proof: Java production compilation and focused
   source review of allow, deny, unauthenticated and cookie-backed request
   paths.
2. Remove sensitive values and untrusted text from flagged log statements.
   Proof: inspect every flagged call site and search for remaining raw values
   at those paths; Java production compilation.
3. Harden responsive-audit output creation. Proof: exercise default and
   caller-selected output paths, including an existing file and a symlink;
   confirm private new files without changing caller directory permissions.
4. Move EventSource to same-origin server proxies and remove token query
   parameters. Proof: inspect both browser URLs, confirm backend requests use
   Authorization headers, and verify that event stream access remains
   restricted by the backend permission checks.
5. Update the vulnerable direct and transitive npm versions, selecting
   patched versions and checking every direct major update against its call
   sites. Proof: frozen install, `pnpm audit`, lint, type-check and production
   build.
6. Record test gaps, run existing repository workflow checks and inspect the
   complete diff. Proof: existing CI-health, AI-SDLC and evaluation checks,
   formatter check and `git diff --check`; review for unrelated files.
7. After the owner publishes and merges the release, refresh GitHub CodeQL
   and Dependabot alerts. Do not dismiss unresolved alerts or report closure
   before GitHub confirms it.

## Risks

- CSRF changes can block legitimate brief-authoring requests or leave a
  cookie-backed path exposed. This is the riskiest step; keep exemptions
  endpoint-specific and verify actual BFF headers/cookies before changing
  matchers.
- The package permission alert may be a false positive. Confirm invalid or
  missing IDs return false before tenant, role, package or assignment checks;
  do not alter correct access behavior to silence the alert.
- Dependency remediation may require a breaking major update (notably Zod).
  Upgrade only after inspecting call sites and passing the complete frontend
  static/build checks; stop and ask the owner if behavior compatibility cannot
  be preserved.
- Product regression tests were removed at the owner's request. Do not add
  or restore them; log needed security behavior coverage and report this limit.
- The current streaming hooks place tokens in query strings. The new
  same-origin proxies must preserve reconnect and refresh behavior while
  leaving event-level authorization on the backend.
- Remote alert counts can remain open until the owner merges fixes to `main`
  and GitHub completes rescanning.

## Rejected alternatives

- Dismiss all alerts as accepted risk — rejected because the owner chose to
  fix vulnerabilities.
- Apply broad package overrides without checking runtime compatibility —
  rejected because the lockfile must resolve to supported, patched versions.
- Re-enable product test suites — rejected because the owner accepted their
  removal and chose to keep workflow checks only.
- Treat a local scan as remote closure — rejected because GitHub evaluates
  the default branch separately.

## Proof

- `cd server && ./gradlew compileJava`
- `pnpm --dir client install --frozen-lockfile`
- `pnpm --dir client lint && pnpm --dir client typecheck && pnpm --dir client build`
- `pnpm --dir client audit`
- `node --test scripts/ci-health/detect-drift.test.mjs scripts/delivery-metrics/measure-delivery.test.mjs evals/evaluation.test.mjs scripts/ai-sdlc/*.test.mjs`
- `node scripts/ai-sdlc/check-changed-format.mjs` and `git diff --check`
- Manual security-path review; post-merge GitHub CodeQL and Dependabot refresh.

## Acceptance

Accepted by: repository owner
Accepted on: 2026-12-16
Evidence: Owner approved the security remediation plan in this conversation,
then confirmed “yes plan accepted” and selected “Fix vulnerabilities.” The
owner's later accepted product-test removal supersedes the earlier test-writing
authorization for product application tests; this plan records those gaps
instead of restoring product tests.
