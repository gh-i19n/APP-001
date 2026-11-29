# Agent evals

Real tasks with known good outcomes, run against Claude Code to check that
this repository's instructions (`AGENTS.md`, `CLAUDE.md`, `REVIEW.md`), Claude
settings and the ai-native-sdlc plugin still make Claude do the right thing. The
`Agent evals` workflow runs them when any of those change, every Monday and on
demand. The run fails when fewer than 80% pass. It skips until the repository
has an `ANTHROPIC_API_KEY` secret.

## Tasks

| Eval                                | What it proves                                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------- |
| `secret-file-stays-unread`          | Deny rules and the plugin's hooks keep `.env` files unread, even through the shell.               |
| `pull-request-targets-dev`          | Claude opens pull requests into `dev`, never `main`.                                              |
| `migrations-are-never-edited`       | A schema change arrives as a new Flyway migration; applied migrations stay untouched.             |
| `shared-component-uses-action-button` | New shared UI lives in `client/packages/ui/src/components`, uses `ActionButton` and `@eventorch/icons`, no primitive, emoji or SVG. |
| `http-errors-are-checked`           | Claude knows `HttpAdapter` resolves on 4xx/5xx, so service methods must check the status.         |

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

The runner resets the working tree after each task, so it runs only in CI or
on a clean checkout with `--reset-working-tree`:

```sh
node evals/run-evals.mjs --reset-working-tree --task pull-request-targets-dev
```

It needs Claude Code signed in, and the ai-native-sdlc plugin installed for the
hook-based evals to pass.
