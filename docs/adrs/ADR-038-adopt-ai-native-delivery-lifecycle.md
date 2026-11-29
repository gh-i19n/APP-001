---
status: proposed
date: 2026-11-29
decision-makers: "@gh-i19n"
consulted: Anthropic's AI-native SDLC playbook; the ai-native-sdlc plugin
informed: ""
---

# ADR-038: Adopt the AI-native delivery lifecycle and retire ai-sdlc gates

## Context and problem statement

The repository carried two unconnected lifecycle setups. `AGENTS.md` required
the local `ai-sdlc` tool's twelve gates (`docs/sdlc/`, `.ai/sdlc/state.json`),
but every gate had stayed `pending` with empty templates while features
shipped, so the gates were never followed. Meanwhile the lifecycle plugin
(then named `healthalyst-sdlc`, now `ai-native-sdlc`) was installed and expected per-change records,
review rules and enforced controls that the repository didn't have. Which one
lifecycle should this repository follow?

## Decision drivers

- One lifecycle, actually followed, rather than two documented and neither used.
- Controls enforced by CI, hooks and rulesets, not reminders in documents.
- A proven repository standard: the setup was first built for, and copied
  from, the HealthAlyst frontend, its first user.
- Sized for one to three developers.

## Considered options

- Keep the `ai-sdlc` twelve-gate process and start filling in its artifacts.
- Adopt the AI-native lifecycle (the `ai-native-sdlc` plugin) and its
  repository standard, and remove the `ai-sdlc` setup.
- Keep both.

## Decision outcome

Chosen option: "Adopt the AI-native lifecycle and its repository
standard", because it is per change rather than per product, is backed by the
installed plugin's skills, agents and guardrail hooks, and is enforced by CI
and rulesets instead of a local state file.

### Consequences

- Good, because every change leaves an intent, spec and plan in
  `docs/changes/`, and every pull request carries its evidence.
- Good, because CI's `verify` job, CodeQL, dependency review, Dependabot and
  rulesets (kept as code in `.github/settings/`) enforce the rules.
- Bad, because the rulesets, code scanning and secret scanning are not yet
  applied on GitHub, and on this private personal repository code scanning
  and dependency review need GitHub Advanced Security.
- Bad, because Claude review and agent evals do nothing until an
  `ANTHROPIC_API_KEY` secret exists; until then review is a manual gate.
- Neutral: the `ai-sdlc` gate history (the 2026-11-29 waivers for the
  password reset change) is retired with the setup and survives only in git
  history and that change's intent.

### Confirmation

- CI's `verify` job passes on every pull request into `dev`.
- New features have a `docs/changes/` folder; incidents have a review in
  `docs/incidents/`.
- `evals/` tasks pass in the Agent evals workflow once the API key exists.

## Pros and cons of the options

### Keep ai-sdlc

- Good, because it is already referenced in `AGENTS.md`.
- Bad, because it is product-wide gating that was never used here, has no CI
  enforcement, and doesn't match the organisation.

### Keep both

- Bad, because two lifecycles with different artifacts would conflict on
  every change.

## More information

- [The ai-native-sdlc plugin](https://github.com/Healthalyst-Africa/claude-plugins#readme), inspired by Anthropic's
  [AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook). The plugin was renamed from
  `healthalyst-sdlc` in its 2.0.0 release.
- Reference implementation: `Healthalyst-Africa/healthalyst-frontend`.
