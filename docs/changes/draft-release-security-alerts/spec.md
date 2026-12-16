# Security alert remediation specification

Status: Accepted · Intent: [intent.md](./intent.md) · Date: 2026-12-16

## Summary

Remediate the CodeQL and Dependabot findings that affect Eventorch on the
release path. GitHub's live default-branch inventory on 2026-12-16 reports 19
CodeQL alerts (12 high, 7 medium) and 147 Dependabot alerts (13 critical,
63 high, 64 medium, 7 low). The repository's current `dev` tree is the
implementation baseline; GitHub alert closure is verified only after the
default branch contains the fixes and is rescanned.

## Behaviour

1. Protected product actions continue to deny callers who lack the required
   organization, event or resource authority. Any unrecognized action or
   missing context fails closed.
2. The Java API remains stateless and accepts bearer or capability headers,
   not cookies. The public brief-authoring BFF checks same-origin metadata on
   unsafe requests. Brief export changes from `GET` to `POST` because it
   updates the export quota; its route, query parameters and response remain
   the same.
3. Logs do not include invitation links, access tokens, personal email
   addresses or other sensitive message content. Untrusted text in logs is
   encoded or reduced to safe diagnostic metadata so line breaks cannot forge
   entries.
4. The responsive audit script writes screenshots and reports into a
   per-run, private temporary directory by default. Explicit output paths keep
   their existing ownership and permissions; output creation must not follow
   attacker-controlled symlinks or overwrite existing files.
5. Browser EventSource connections use same-origin server routes. Access
   tokens never appear in request URLs; the server reads the existing HttpOnly
   session cookie and forwards the token only in the backend Authorization
   header. Event-level authorization remains enforced by the backend. The
   API's bearer-token resolver no longer accepts access tokens in query
   parameters.
6. Direct and transitive npm dependencies resolve to versions outside every
   applicable vulnerable range reported for the release baseline. Product
   behavior and supported build/runtime constraints remain intact.
7. Findings are fixed in source or dependencies. A finding is dismissed only
   if repository evidence proves it inaccurate; no blanket dismissal or
   risk-acceptance closure is in scope.

## Screens and states

No user-facing screen is added. Export keeps the same path, parameters, file
and response, but callers must use `POST` because the old `GET` changed a
stored quota. Authorization and error outcomes otherwise remain unchanged.

## Data and API

The brief export HTTP method changes from `GET` to `POST` so a state-changing
operation no longer uses a safe request type. Its route, parameters and
response stay the same, and the existing BFF client is updated. No stored
data model changes. Sensitive values are removed from logs. No new
personal-data collection, sharing, retention or external processing is
introduced.

## Validation

- Compile the Java production sources.
- Run the frozen pnpm install, frontend lint, type-check and production build.
- Run the existing CI-health, AI-SDLC and evaluation checks; do not recreate
  the removed product test suites.
- Run dependency audit and repository formatting/diff checks.
- Inspect both stream URLs and confirm tokens are forwarded only in the
  backend Authorization header.
- Verify CodeQL and Dependabot results again in GitHub after the changes reach
  the default branch. Local validation alone does not close remote alerts.

## Accessibility

No user interface changes.

## Privacy, security and offline

The change removes personal data from logs and adds no data flow. The owner
decided that no DPIA update is required. Authorization, CSRF, log handling,
temporary-file handling and dependency supply-chain risks are in scope. The
application has no offline behavior affected by this change.

## Out of scope

- Product feature changes, unrelated dependency upgrades, unrelated API
  changes, database changes, production deployment, opening a pull request,
  and publishing or merging branches.
- Dismissing alerts to reduce counts or treating a local scanner result as
  proof that GitHub closed an alert.
- Restoring or adding product application tests after the owner's accepted
  product-test removal.

## Concerns

- CodeQL reports on the package guard and stateless Spring CSRF configuration
  require source review before disposition. The package guard denies missing
  context; the API uses header credentials and browser-cookie operations stay
  behind the same-origin BFF. Only evidence-supported false-positive
  dispositions are permitted.
- Changing export from `GET` to `POST` is needed because export increments a
  stored quota. Update and verify the only in-repository caller, the BFF
  client; do not change the response or capability checks.
- Some direct dependency fixes may require a major version update — owner
  decides if a required update changes product behavior or compatibility.
- Product regression tests are absent by owner decision — owner decides
  separately if that policy changes.

## Acceptance

Accepted by: repository owner
Accepted on: 2026-12-16
Evidence: Owner accepted the security specification in this conversation,
approved the plan, and chose “Fix vulnerabilities.” The owner also decided
that no DPIA update is required.
