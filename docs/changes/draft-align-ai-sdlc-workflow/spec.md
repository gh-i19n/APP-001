> **Superseded:** The current direction is recorded in
> [draft-codex-native-ai-sdlc](../draft-codex-native-ai-sdlc/intent.md),
> [specification](../draft-codex-native-ai-sdlc/spec.md) and
> [plan](../draft-codex-native-ai-sdlc/plan.md). This file is retained as
> historical evidence.

# Generic AI SDLC workflow specification

Status: Accepted · Intent: [intent.md](./intent.md) · Date: 2026-12-05
Cleanup decision accepted by the owner on 2026-12-11.

## Summary

Keep the repository's generic six-stage AI SDLC for work done with Claude,
Codex or people. Remove automated pull request creation and the custom review
check. The repository owner creates, reviews and merges pull requests.

## Workflow

1. **Plan:** record the intent and have the product owner accept the outcome.
2. **Design:** record the specification and have the lead developer accept it.
3. **Build:** write and accept an implementation plan before substantial work;
   small fixes use the documented exception.
4. **Test:** run relevant existing checks and record their actual results.
   Independent assistant reviews provide evidence; only a person accepts
   human gates.
5. **Deploy:** the owner creates a feature PR into `dev`, reviews it, and
   decides whether to merge. The owner creates release PRs from `dev` into
   `main` using `prepare-release` evidence.
6. **Maintain:** document incidents and route follow-up work through the
   affected lifecycle stage.

Claude and Codex use the same accepted change record. New tests need explicit
owner authorization. No agent may claim human acceptance, the owner's review,
or merge a PR for the owner.

## Pull request and branch rules

- No GitHub App or workflow creates PRs, requests reviews or pushes changes to
  PR branches from review comments.
- No Code Owners file automatically requests the owner to review PRs.
- No custom review status check or required PR approval blocks merges. The
  owner may perform their own review before merging.
- Keep the PR requirement, required `verify` and `Dependency review` checks,
  CodeQL scanning, branch deletion protection and force-push protection.
- Preserve the six-stage records, AI SDLC tests, formatting check, policy
  hooks, evaluation tooling and normal CI workflows.

## Acceptance criteria

| ID  | Expected outcome                                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1 | Claude and Codex can find the same lifecycle procedures and resume the same accepted change record.                                                                                                        |
| AC2 | Missing or declined human acceptance prevents progression; assistants cannot supply that acceptance.                                                                                                       |
| AC3 | Existing policy, formatting and evaluation checks remain available and are not weakened.                                                                                                                   |
| AC4 | No automated PR-creation workflow, custom review workflow/checker or App-specific credential remains.                                                                                                      |
| AC5 | Live and local rulesets keep the PR requirement, `verify`, `Dependency review`, CodeQL, deletion protection and force-push protection, with no review approval requirements or custom review status check. |
| AC6 | The owner creates, reviews and merges PRs; ordinary CI still runs.                                                                                                                                         |
| AC7 | Unverified hook/provider behavior is disclosed and is not described as working without evidence.                                                                                                           |

## Data, security and accessibility

No product endpoint, schema or customer-data flow changes. Keep existing
credential protections and least-privilege controls. Do not log secrets.
Developer-facing failure messages identify the failed check and next action.

## Validation evidence

Record source checks, workflow tests, formatting, YAML and JSON validation,
and live GitHub readback in [verification.md](./verification.md). Existing
application test failures are outside this cleanup and must not be hidden,
weakened or presented as passing.

## Acceptance

Accepted by: repository owner
Accepted on: 2026-12-11
Evidence: Owner instructed removal of the PR App and review gate and specified that they will create, review and merge PRs themselves.
