> **Superseded:** The current direction is recorded in
> [draft-codex-native-ai-sdlc](../draft-codex-native-ai-sdlc/intent.md),
> [specification](../draft-codex-native-ai-sdlc/spec.md) and
> [plan](../draft-codex-native-ai-sdlc/plan.md). This verification is retained
> as historical evidence and does not describe the current setup.

# Generic AI SDLC workflow cleanup verification

Date: 2026-12-11 · Branch: `codex/remove-automated-pr-review-gate`
Status: the App-based PR and review automation has been removed locally and
from active GitHub controls. Developer Settings now shows no GitHub Apps.

## Removed

- GitHub App PR workflow and the custom review workflow.
- Claude's PR-comment workflow, which could push a fix to a PR branch.
- App token, PR creation, release-report enforcement and review-check helper
  scripts.
- Tests that existed only for the removed review checker. The AI SDLC stage,
  policy-hook, formatting and evaluation tests remain.
- The Code Owners file, which automatically requested the repository owner to
  review PRs, and the review section in the PR template.
- The `ai-sdlc-pr` Actions environment. No repository Actions secret is named
  for the removed App.

## GitHub readback

- `Protect dev` and `Protect main` remain active. Both require a pull request,
  `verify` and `Dependency review`; both retain branch deletion, force-push
  and CodeQL protections.
- Both rulesets now require zero approvals. Code-owner approval, stale-review
  dismissal, last-push approval, review-thread resolution, extra approval for
  unattributed changes and the custom review status check are off.
- The `Claude review` workflow is disabled, so new PRs will not run its
  failing review job. Claude's PR-comment workflow is also disabled, so review
  comments cannot trigger an automated branch write. Ordinary CI, Dependency
  review, CodeQL and Agent eval workflows remain active.
- The `ai-sdlc-pr` environment is absent from the repository environment list.
- GitHub's Developer Settings page shows no GitHub Apps; the App no longer
  appears in the account list.
- Existing PR #51 still displays failed checks from the old review run
  (`AI SDLC review` and `review / Claude review`, run `48785254128`). They are
  historical results; the current rulesets do not require them. GitHub reports
  the PR as mergeable and has no review decision. The PR was left untouched.

## Checks run

- `node --test scripts/ci-health/detect-drift.test.mjs scripts/delivery-metrics/measure-delivery.test.mjs evals/evaluation.test.mjs scripts/ai-sdlc/*.test.mjs` — **65 passed, 0 failed**.
- `node scripts/ai-sdlc/check-changed-format.mjs` — **passed**.
- `node scripts/ai-sdlc/check-change.mjs --record docs/changes/draft-align-ai-sdlc-workflow --stage build` — **passed** after recording the owner-approved cleanup amendment.
- `jq` parsed both local ruleset files; `git diff --check` — **passed**.
- PyYAML parsed all remaining GitHub workflow files — **passed**.

`actionlint` was not available in the local environment (`command not found`),
so its additional GitHub Actions checks were not run. Full backend and frontend
application gates were not run; product changes are outside this cleanup.

## Scope and remaining state

The six-stage AI SDLC remains available. The owner creates, reviews and merges
PRs; ordinary CI still runs. This removes the review blocker, while normal
formatting, product, security or CI failures can still occur when their checks
find real issues.

The cleanup commit was pushed on `codex/require-ai-pr-human-review` and is
also the head of open PR #51's four earlier commits. This clean branch starts
from current `origin/dev` to avoid duplicating those commits. Both PRs touch
some of the same workflow documentation, the PR template and review-specific
tests; review their file-level overlap before merging. The unrelated local
modification to `server/gradlew.bat` is not part of this change.
