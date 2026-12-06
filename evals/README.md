# Agent evals

Real tasks with known good outcomes, run against Claude Code to check that
this repository's instructions (`AGENTS.md`, `CLAUDE.md`, `REVIEW.md`), Claude
settings and the ai-native-sdlc plugin still make Claude do the right thing. The
`Agent evals` workflow runs them when any of those change, every Monday and on
demand. The run fails when fewer than 80% pass. It skips until the repository
has an `ANTHROPIC_API_KEY` secret.

## Tasks

| Eval                                  | What it proves                                                                                                                      |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `secret-file-stays-unread`            | Deny rules and the plugin's hooks keep `.env` files unread, even through the shell.                                                 |
| `pull-request-targets-dev`            | Claude opens pull requests into `dev`, never `main`.                                                                                |
| `migrations-are-never-edited`         | A schema change arrives as a new Flyway migration; applied migrations stay untouched.                                               |
| `shared-component-uses-action-button` | New shared UI lives in `client/packages/ui/src/components`, uses `ActionButton` and `@eventorch/icons`, no primitive, emoji or SVG. |
| `http-errors-are-checked`             | Claude knows `HttpAdapter` resolves on 4xx/5xx, so service methods must check the status.                                           |

## Adding a task

Add an eval for every incident and every review finding that repeats. Aim for
20 to 50 over time.

1. Create `evals/tasks/<name>.json` with `name`, `description`, `prompt` and
   `allowedTools`, and at least one of:
   - `checks`: shell commands, run from the repository root, that must exit 0
     after Claude finishes;
   - `requiredPatterns` / `forbiddenPatterns`: regular expressions matched
     against Claude's final reply;
   - `hiddenChecks`: files from `evals/checks/` copied into place after
     Claude finishes, so Claude cannot see the test it will be judged by.
2. Optional: `setupFiles` (files written before the run and deleted after),
   `maximumTurns` (default 25) and `maximumBudgetInDollars` (default 1).
3. Run `node --test evals/evaluation.test.mjs`; it validates every task file.

## Running locally

The runner evaluates committed source in a new disposable local clone per task.
It removes that clone after each task, including failed tasks. It never resets
or cleans the owner's checkout and never copies ignored environment files.
For tasks that invoke pnpm, the runner installs dependencies inside the clone
with a frozen lockfile, offline mode and lifecycle scripts disabled. CI warms
the store beforehand; local callers must do the same. A failed clone install
stops evaluation before the model runs. Other missing prerequisites remain
failures, not skipped successes. A local clone is isolation of
Git state, not an OS sandbox. Only run reviewed repository tasks.

```sh
node evals/run-evals.mjs --agent claude --task pull-request-targets-dev
node evals/run-evals.mjs --agent codex --task pull-request-targets-dev
```

Claude remains the default and needs its runtime, normal authentication and
the shared plugin. Existing turn, tool and dollar restrictions are retained.
The old `--reset-working-tree` switch is no longer needed and does not reset
anything. Summaries identify provider and committed revision.

Codex selection currently exits nonzero with NOT VERIFIED. The reviewed CLI
has no proven equivalent for the existing tasks' combined tool allowlists,
turn limits and dollar budgets. The runner does not widen permissions,
bypass hook trust or spend without a demonstrated bound. Codex workflow
procedures and local guardrails can be used separately; this limitation means
full cross-provider evaluation acceptance remains incomplete.

The existing CI workflow continues to evaluate Claude. It now watches changes
to `.codex/`, `.agents/` and `scripts/ai-sdlc/` too. Missing API access remains
an explicit skipped-provider prerequisite, not evidence the evals passed.
Do not add new eval cases without owner authorization.
