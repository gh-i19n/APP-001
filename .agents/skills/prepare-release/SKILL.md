---
name: prepare-release
description: Produce a read-only release readiness report for changes moving from the integration branch to production.
---

# Prepare a release

This skill gathers evidence and recommends Ready or Not ready. It does not
merge, push, tag, or deploy.

1. Read `AGENTS.md`, the development guide, relevant incident records, and the
   current release procedure.
2. Refresh remote refs when authorized and compare the exact integration and
   production branches. List commits and merged pull requests in the range.
3. Verify checks for each included change and the latest integration-branch
   CI run. Confirm each feature change has its accepted record.
4. Review the release diff for configuration, data migrations, API contracts,
   dependency or security findings, and required coordination with other
   services.
5. Check applicable incidents, deployment steps, and a verified rollback
   path. State any evidence that is unavailable.
6. Report status, included changes, pre-release actions, risks, and rollback
   evidence. The owner decides whether to create and merge a release PR.

Do not call a release ready while a blocking check or unresolved release risk
remains. Do not treat an assistant's report as owner approval.
