# Codex-native AI SDLC specification

Status: Accepted · Intent: [intent.md](./intent.md) · Date: 2026-12-18

## Summary

Keep Eventorch's six-stage AI SDLC and make Codex the repository's supported
coding assistant. Codex must be able to discover and invoke the workflow and
its stage procedures from the repository, follow the same human acceptance
gates, and use Codex-native hooks where local automation is appropriate.

## Behaviour

1. A request to `$ai-sdlc` routes Codex through Plan → Design → Build → Test →
   Deploy → Maintain, resumes the current accepted change record, and does not
   ask again for an acceptance already recorded.
2. Each reusable procedure is directly discoverable as a Codex skill:
   `$write-intent`, `$write-spec`, `$write-plan`, `$write-adr`,
   `$verify-change`, `$open-pull-request`, `$prepare-release` and
   `$review-incident`. Each procedure links to the same templates and shared
   policy. The user can also ask Codex in ordinary language.
3. Intent, specification and plan remain separate records and human gates.
   Codex can prepare evidence, but cannot supply owner acceptance, claim the
   owner's review, merge, or publish a pull request without a direct request.
4. Feature pull requests target `dev`; release pull requests go from `dev` to
   `main`. Existing ordinary CI and repository-owner controls remain in force.
   No automated PR authoring or AI-review gate is introduced.
5. Codex-local policy and formatting automation use `.codex/hooks.json` and
   Codex-compatible handlers. Hook documentation explains that project hooks
   run only after the owner reviews and trusts them, and that local hooks are
   not a substitute for CI or GitHub protections.
6. Day-one commands and project-specific guidance currently stored in
   `CLAUDE.md` remain available in agent-neutral repository documentation.
   Codex uses `AGENTS.md` and the repo-local skills as its entry point.
7. Active workflow files no longer install, invoke or require Claude Code,
   Claude plugins, the Healthalyst plugin repository, or an Anthropic API key.
   Deterministic AI-SDLC checks remain part of CI. Provider-based model runs do
   not run automatically in GitHub Actions or silently skip and report success.
8. The prior accepted tool-adapter decision and workflow records remain as
   truthful history. A new decision record supersedes the active Claude
   adapter choice. Replaced third-party material is independently authored;
   any retained third-party material keeps its required license notices.

## Screens and states

Not applicable. This changes repository tooling, instructions and CI, not the
Eventorch user interface.

## Data and API

No product API or application data changes. Workflow records contain only
ordinary change descriptions and acceptance evidence; never add credentials,
personal data or tokens to them.

## Validation

- Validate each Codex skill's discoverability metadata and references.
- Validate `.codex/hooks.json` and exercise policy and formatter handlers with
  safe fixtures. A direct handler check is not evidence that Codex loaded or
  trusted the hook.
- Keep the existing authorized AI-SDLC regression checks and update their
  expectations for Codex-only workflow behavior. Do not delete or weaken them.
- Keep normal CI checks, including formatting, build and dependency review,
  unchanged except for removing provider-specific workflow automation.
- Do not claim Codex app behavior was verified unless the actual skill and
  trusted-hook journeys were exercised in Codex.

## Accessibility

Not applicable. No user interface changes.

## Privacy, security and offline

- No credentials are added to the repository or CI.
- Codex hooks are local guardrails and can fail to load or be untrusted. Keep
  server-side authorization, CI and GitHub protections as the enforcement
  layers for repository and product rules.
- Do not grant CI an OpenAI credential to replace the removed provider-based
  evaluations. Local Codex use follows the user's existing Codex sign-in.

## Out of scope

- Eventorch product features, including its in-product Anthropic model
  provider.
- Changes to GitHub branch protections, secrets, billing, Actions
  environments, or PR/review automation.
- Removing old accepted records or rewriting the repository's commit history.
- Product regression tests or application behavior changes.

## Concerns

- Codex hooks differ from Claude hooks. The owner accepts equivalent workflow
  outcomes and repository rules; identical hook payloads or runtime behavior
  are not required.
- The owner accepts keeping the in-product Anthropic provider outside this
  coding-agent workflow change.
- The owner accepts keeping historical records truthful while removing the
  former setup from active instructions and configuration.

## Acceptance

Accepted by: Repository owner
Accepted on: 2026-12-18
Evidence: User accepted the specification in this Codex conversation.
