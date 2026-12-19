# Verification

Status: Local code checks pass; host-level activation remains unverified.

## Checks run

- `node --test scripts/ci-health/detect-drift.test.mjs scripts/delivery-metrics/measure-delivery.test.mjs evals/evaluation.test.mjs scripts/ai-sdlc/*.test.mjs` — 129 passed, 0 failed.
- `node scripts/ai-sdlc/check-changed-format.mjs` — passed.
- `node scripts/ai-sdlc/check-change.mjs --record docs/changes/draft-codex-native-ai-sdlc --stage build` — prerequisites satisfied. This does not grant release approval.
- `git diff --check` — passed.
- `node --check` for all 12 changed JavaScript files — passed.
- Regression checks reject shell process substitution, ANSI-C quoting, brace expansion, pathname globs, shell evaluation, nested shell commands and Git alias indirection around protected Git/GitHub commands or file access. Pushes require explicit refspecs. File policy checks sensitive-file operands for configured readers, copy/archive/transfer commands, including GitHub CLI uploads, curl `name@file` forms, resolved symlink targets and hard-linked aliases; the formatter skips multiply linked files. The evaluator rejects a pre-existing `.codex-tmp` symlink before starting Codex. This command-pattern coverage does not replace OS sandbox enforcement.
- The installed Codex CLI accepted the generated permission-profile TOML in non-model commands. No model evaluation was started.
- No Claude configuration or integration remains. The acceptance policy retains a denylist regression for AI-labeled approvers so an assistant cannot claim human acceptance. No Healthalyst or Okrena branding or links remain in the active operator docs, skills, hooks, evaluation runner or GitHub workflows. Historical change records and Eventorch's in-product AI provider remain outside this change.

## Not verified

- No model-based evaluation ran; it uses the owner's Codex account and may incur charges.
- Effective sandbox enforcement was not proven. A local `codex sandbox` probe could not execute the installed Codex binary inside the host sandbox. Codex also documents that named permission profiles do not compose with legacy `sandbox_mode`, and the runner cannot read back cloud-managed effective permissions. The evaluation instructions require administrator confirmation before use on a managed Codex account.
- The policy hook is a command-pattern guard, not an OS security boundary. Arbitrary scripts executed through Node, Python or other tools can read or copy workspace files; effective sandbox enforcement is needed for that guarantee.
- This live Codex session invoked the configured PreToolUse policy hook and blocked a shell command containing hidden expansion, confirming that policy hook loaded for this session. PostToolUse formatter activation and skill discovery were not independently confirmed in a fresh session.
- GitHub Actions and application build/runtime checks were not run in this local verification.

## Working tree

The workflow edits remain uncommitted on `codex/codex-native-ai-sdlc`, based directly on local `dev`. The previously accepted Flyway and JSONB startup fix remains on its separate local branch, `codex/fix-flyway-schema-history`; it was not included in this workflow change. The existing `client/apps/eventorch-app/next-env.d.ts` modification and untracked `client/apps/eventorch-app/AGENTS.md` were preserved.
