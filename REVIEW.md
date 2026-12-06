# Review rules

The reviewer assesses every pull request with these rules. Its findings inform the
person who approves; they never approve or block a pull request on their own.
Until the `ANTHROPIC_API_KEY` secret exists, the author applies these rules by
hand and records the findings under **Manual review** in the pull request.

For Codex, use the repository AI SDLC skill and its read-only reviewer guides.
Review `.codex/`, `.agents/` and `scripts/ai-sdlc/` as policy and permission
changes. Configuration presence does not prove runtime enforcement.

## Passes

Review the diff once for each pass and tag every finding with its pass.

1. **[bug]** Correctness: wrong behaviour; missing loading, empty, error,
   unauthorised or recovery states; service methods that ignore a non-success
   `HttpAdapter` response; stale or racing queries and mutations; check-then-act
   races in transactions (for example a single-use token checked in Java and
   updated without a condition); JPA changes without a matching Flyway
   migration; broken keyboard or focus behaviour.
2. **[security]** Security and privacy: authorisation decided only in the
   browser or missing on a controller; tenant or organisation scoping missing
   from a query; unvalidated external input at a controller or BFF route;
   tokens, credentials or personal data in URLs, logs, query keys or browser
   storage; secrets in `NEXT_PUBLIC_*` values; untrusted input inside a
   workflow `run:` script.
3. **[policy]** Compliance with `AGENTS.md`, `CLAUDE.md`, `docs/rules/` and the
   change's `docs/changes/` records: hexagonal layer boundaries and controller
   size, feature-owned code in `src/features/`, icons from `@eventorch/icons`,
   GitLab illustrations from `@eventorch/ui` (never an icon beside one),
   `ActionButton` and other `@eventorch/ui/components/*` compositions instead
   of shadcn/Radix primitives, no divider lines, `cn()` for class names, edited applied migrations, and behaviour the specification did not
   ask for.

## Severity

- **Important:** breaks behaviour, leaks data, blocks a task for keyboard or
  screen reader users, or breaks a rule in `AGENTS.md`. Give the failure
  scenario.
- **Nit:** anything else worth saying. Report at most five and summarise the
  rest as a count.

Say plainly when there are no Important findings.

## Skip

- `pnpm-lock.yaml`, `next-env.d.ts`, `*.tsbuildinfo`, `build/` and other
  generated files.
- Formatting, lint and type errors, which CI and the hooks enforce.
- Images under `docs/screenshots/`, except to confirm each new or changed
  screen has one.
