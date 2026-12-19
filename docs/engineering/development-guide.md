# Development guide

Use this page for day-one commands and practical project notes. The binding
engineering rules are in [`AGENTS.md`](../../AGENTS.md); the AI SDLC process is
in [`ai-sdlc-workflow.md`](ai-sdlc-workflow.md).

## Common commands

Run these from the repository root unless the command changes directory.

| Purpose                            | Command                                                                                                                                                       | Expected result                       |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Install frontend dependencies      | `pnpm --dir client install --frozen-lockfile`                                                                                                                 | Lockfile-respecting install completes |
| Start PostgreSQL                   | `docker compose up -d postgres`                                                                                                                               | Database reports healthy on port 5433 |
| Compile backend                    | `cd server && ./gradlew compileJava`                                                                                                                          | Gradle build succeeds                 |
| Check planner types                | `pnpm --dir client --filter @eventorch/planner typecheck`                                                                                                     | Exit code 0                           |
| Frontend checks                    | `pnpm --dir client lint && pnpm --dir client typecheck && pnpm --dir client build`                                                                            | Each workspace task succeeds          |
| Workflow checks                    | `node --test scripts/ci-health/detect-drift.test.mjs scripts/delivery-metrics/measure-delivery.test.mjs evals/evaluation.test.mjs scripts/ai-sdlc/*.test.mjs` | All listed checks pass                |
| Check formatting for changed files | `node scripts/ai-sdlc/check-changed-format.mjs`                                                                                                               | No changed-file formatting errors     |

Start the backend and planner in separate terminals:

```sh
./server/gradlew -p server bootRun
pnpm --dir client dev
```

The planner runs on port 3003 and the backend on port 8080 with the local
configuration. Confirm the selected services and ports before starting other
applications.

## Project notes

- `HttpAdapter` resolves responses for HTTP 4xx and 5xx. A service must check
  the response status and throw on failure so the UI does not treat an error
  as success.
- Local environment files are intentionally private. Use variable names from
  `.env.example`; never print or copy secrets. For frontend commands, supply
  documented public test values in the command environment instead of writing
  an environment file.
- `application-local.yml` is ignored and may be absent in a linked worktree.
  If the local profile is needed, point Spring at the main checkout's file
  with `SPRING_CONFIG_ADDITIONAL_LOCATION=file:<main-checkout>/server/src/main/resources/application-local.yml`.
  Do not read or copy that file.
- The local email profile can send real email. Set
  `EVENTORCH_EMAIL_PROVIDER=none` when exercising an email flow.
- Use only the variants defined by a component. An unknown variant may render
  without the intended styling.
- A notice or empty state with an illustration does not also use an icon.
- Linked worktrees may lack local environment files. When a documented local
  check requires public build values, use the non-secret placeholders from the
  relevant CI workflow.

## Verification

Run the narrowest relevant checks first, then the required checks for every
area changed. For interface changes, use the real journey at desktop and mobile
widths, check the browser console and network activity, and save screenshots
under `docs/screenshots/<change-name>/`. Exercise failure and permission paths.
Report commands and outcomes exactly; list anything not checked and why.
