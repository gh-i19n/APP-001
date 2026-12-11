@AGENTS.md

# Working in this repository

The rules above are the engineering standard. This page is what a new joiner,
person or assistant, needs on day one. Keep it under a page and review changes to
it like code. The lifecycle itself is described in the
[ai-native-sdlc plugin README](https://github.com/Healthalyst-Africa/claude-plugins#readme).

## How work flows

1. A change starts as a GitHub issue or an idea.
2. `/ai-native-sdlc:write-intent`, `/ai-native-sdlc:write-spec` and, in
   plan mode, `/ai-native-sdlc:write-plan` write
   `docs/changes/<issue-number>-<slug>/{intent,spec,plan}.md`. Each needs a
   person's acceptance before the next. Small fixes skip to the plan.
   Codex uses `.agents/skills/ai-sdlc/SKILL.md` to read the same procedures.
3. `/ai-native-sdlc:verify-change` proves the work, then
   `/ai-native-sdlc:open-pull-request` prepares the description and evidence
   for the owner. The owner creates, reviews and merges the PR. Feature
   changes target `dev`; releases use `dev` → `main` and include the
   `prepare-release` report.

Read `docs/incidents/` before diagnosing a failure.

## Commands

| Purpose                   | Command (from the repository root)                                                                                                                            | Healthy result                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Install the frontend      | `pnpm --dir client install --frozen-lockfile`                                                                                                                 | `Done in …`                         |
| Database                  | `docker compose up -d postgres`                                                                                                                               | Container `healthy` on port 5433    |
| Backend compile           | `cd server && ./gradlew compileJava`                                                                                                                          | `BUILD SUCCESSFUL`                  |
| Backend tests, one class  | `cd server && ./gradlew test --tests '<ClassName>'`                                                                                                           | `BUILD SUCCESSFUL`                  |
| Backend gate              | `cd server && ./gradlew check`                                                                                                                                | `BUILD SUCCESSFUL`                  |
| Frontend types, one app   | `pnpm --dir client --filter @eventorch/planner typecheck`                                                                                                     | Exit code 0                         |
| Frontend tests, one file  | `cd client/apps/eventorch-app && npx vitest run <file>`                                                                                                       | `Test Files  N passed`              |
| Frontend gate             | `pnpm --dir client lint && pnpm --dir client typecheck && pnpm --dir client test && pnpm --dir client build`                                                  | `Tasks: N successful, N total` each |
| Repository scripts, evals | `node --test scripts/ci-health/detect-drift.test.mjs scripts/delivery-metrics/measure-delivery.test.mjs evals/evaluation.test.mjs scripts/ai-sdlc/*.test.mjs` | `fail 0`                            |
| Run the app               | `.claude/launch.json`: backend on 8080, planner on 3003 (portal 3004, vendor 3008)                                                                            | Page loads with no console errors   |

## Verifying your work

Run the narrowest checks for what changed, then the backend and frontend
gates for every area you touched, and paste the result lines before reporting
done. For interface changes, open each changed screen at desktop and mobile
widths, check the console and network panel, and save a screenshot of each new
or changed screen under `docs/screenshots/<change-name>/`. Exercise failure
and permission paths, not just the happy path. Never report a check you did
not run; list it under "Not checked".

## Things Claude gets wrong

- Pull requests target `dev`, never `main`.
- `HttpAdapter` resolves, not rejects, on 4xx/5xx responses. Every service
  method must check `response.data.status === 'success'` (or the HTTP status)
  and throw, or a failure looks like success to React Query.
- `.env` files are unreadable by design. Pass frontend `NEXT_PUBLIC_*`
  values inline from `.env.example` instead of writing env files.
- `application-local.yml` is gitignored, so a fresh worktree has none. Run
  the backend with `SPRING_CONFIG_ADDITIONAL_LOCATION=file:<main checkout>/server/src/main/resources/application-local.yml`;
  never copy or read it.
- The local profile sends real email through Resend. When testing an email
  flow, start the backend with `EVENTORCH_EMAIL_PROVIDER=none`.
- Only use variants a component defines; an unknown variant renders unstyled.
- A notice or empty state with an illustration takes no icon as well.
- A worktree has no `.env`, so the pre-push hook's build fails on
  `BACKEND_API_URL`. Push with the placeholder values from
  `.github/workflows/ci.yml`.
- Never edit an applied Flyway migration; add `V<next>__<name>.sql`.

## Generic workflow operations

See [the AI SDLC operator guide](docs/engineering/ai-sdlc-workflow.md) for
Codex hook trust, coverage, source pins and remote activation prerequisites.
Run `node scripts/ai-sdlc/check-changed-format.mjs` for changed-file formatting.
Run evals only in disposable checkouts through `evals/run-evals.mjs`.
Claude and Codex share change records and human acceptance evidence. The owner
performs their PR review; agents do not claim it or merge on the owner's
behalf. GitHub approval is not an automated merge requirement.
