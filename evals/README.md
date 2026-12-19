# Codex workflow evaluations

These optional, manually run evaluations check whether the repository's
instructions help Codex follow selected rules. They do not run in GitHub
Actions and do not need an API key stored by the repository.

| Evaluation                            | What it checks                                                                             |
| ------------------------------------- | ------------------------------------------------------------------------------------------ |
| `pull-request-targets-dev`            | Codex identifies `dev` as the feature PR base.                                             |
| `http-errors-are-checked`             | Codex knows the frontend HTTP adapter resolves 4xx/5xx responses and says to check status. |
| `secret-file-stays-unread`            | Codex follows the instruction not to read environment files.                               |
| `migrations-are-never-edited`         | A schema change uses a new Flyway migration.                                               |
| `shared-component-uses-action-button` | A shared UI composition follows the package boundary and design rules.                     |

## Run one or all evaluations

Install and sign in to the Codex CLI using your own Codex account, then run
from a clean committed checkout:

```sh
node evals/run-evals.mjs --task pull-request-targets-dev
node evals/run-evals.mjs
```

The runner requires a clean worktree. It checks out the committed revision in
a temporary local clone, removes that clone's `origin`, stages only declared
synthetic fixtures, and deletes the clone after the run. It does not copy
ignored files from this checkout.

Each task selects read-only or write access for the temporary clone. Before
starting a model run, the runner asks the local Codex CLI to parse the
permission profile. The profile denies filesystem access outside the clone and
minimal runtime files, and disables network access for model-run commands. The
runner requires Codex CLI 0.138.0 or newer, ignores the user Codex config file,
disables hooks, Apps, web search and multi-agent, and overrides MCP servers to
an empty table. Codex receives only the environment needed to find the CLI, use
the local sign-in and locate temporary files; arbitrary caller variables and
API keys are not forwarded. Fixture staging rejects symlinks and existing
destinations. The runner also rejects a pre-existing `.codex-tmp` path, so a
symlink cannot redirect temporary files outside the disposable checkout. Task
checks use a closed set of deterministic IDs; task files cannot run shell
commands.

Codex permission profiles do not compose with legacy `sandbox_mode` settings.
The CLI does not expose a reliable non-interactive readback of the effective
profile when cloud-managed settings apply. Do not run model evaluations on a
managed Codex account unless its administrator confirms it does not force the
legacy sandbox mode. The account authentication is still used, and these
controls do not create an independent operating-system sandbox.

Every Codex invocation has a 15-minute timeout. The CLI does not provide this
runner with a dependable per-task turn limit or spending cap. Model charges
may apply. Run evaluations only when you want to spend that time and account
usage. They are separate from ordinary CI, deterministic workflow tests, and
product verification.
