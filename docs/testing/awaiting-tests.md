# Awaiting tests

Tests a change needs but that nobody has written yet. This is the
awaiting-tests log described in `docs/rules/standard.md` (rule 4): add an
entry instead of writing a new test, and write it only when the repository
owner picks the entry. Remove an entry when its test lands.

## Tests owed

| Area                                   | Behaviour to cover                                                                                                                                                                   | Why it matters                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Security remediation                   | Brief export quota changes only on same-origin `POST`; the old `GET` cannot consume quota.                                                                                           | Prevents a cross-site request from exhausting export capacity.                            |
| Security remediation                   | SSE proxies reject cross-origin browser requests, keep access tokens out of URLs, and forward authorization only in the backend header while preserving event scoping and reconnect. | Protects session credentials and event data after moving EventSource behind the BFF.      |
| Security remediation                   | Sensitive email, invitation, provider, brief and page content never appears in application logs or responsive-audit process output.                                                  | Prevents personal data, links and untrusted text from entering log storage or CI output.  |
| Security remediation                   | Responsive audit uses a private unique output directory and never follows/replaces a target file or changes the selected parent directory's permissions.                             | Prevents symlink and predictable temporary-file attacks.                                  |
| `CompleteStageService`                 | Coordination is blocked without an approved baseline                                                                                                                                 | New gate from 4dbb6a23 has no test                                                        |
| `CoordinationControlHandoverService`   | A retry without a baseline throws                                                                                                                                                    | New guard from 4dbb6a23 has no test                                                       |
| `scripts/ai-sdlc/policy-hook.test.mjs` | A denied PreToolUse response writes its blocking reason to stderr alongside structured JSON.                                                                                         | Without stderr, Codex reports exit 2 as a hook failure instead of blocking the tool call. |

## Coverage removed on 2026-11-29

### `client/apps/eventorch-app/src/features/collaboration/tests/messages-model.test.ts`

Deleted at the owner's request because its 14 type errors blocked the
pre-push hook. It imported eleven functions that were never built
(`buildPackageConversations`, `filterPackageConversations`,
`isPackageLeadRequest`, `laneThread`, `messageLaneOf`,
`notifiablePackageMemberIds`, `participantSummary`,
`resolveMessageRecipients`, `stripLaneFlag`, `stripPackageLeadFlag`,
`teamMembershipRole`).

**Decision first:** is the package message "lane" and escalation design still
wanted? If yes, it needs an intent and spec. If no, rewrite the conversation
tests against `buildThreadConversations` and `filterThreadConversations` in
`features/collaboration/utilities/messages-model.ts`.

| Behaviour                                                             | Was passing |
| --------------------------------------------------------------------- | ----------- |
| Uses clock time for today and a date for older activity               | No          |
| Sorts conversations by latest activity; empty threads stay selectable | No          |
| Searches package, participant and message text together               | No          |
| Orders a thread oldest-first and summarises participants              | No          |
| Keeps only a still-available conversation selected                    | No          |
| Notifies reachable planning-team members without manual selection     | No          |
| Flags blocked, review and at-risk packages from real package state    | Yes         |
| Keeps each escalation lane to its flagged requests and replies        | No          |
| Routes lane requests to the lane target, otherwise the team           | No          |
| Gates package chat on package-team membership, not event role         | No          |

## History

On 2026-11-29 three frontend test files that failed on `main`
(`messages-model`, `stakeholder-overview`, `open-items-panel`) were deleted on
`dev` at the owner's request. Merging `dev` into `vendor-portal` kept
`vendor-portal`'s rewritten copies of all three under
`client/apps/eventorch-app/src/features/`, so that coverage was not lost.

## Application test coverage removed on 2026-12-16

At the repository owner's request, all application test suites were removed:
48 backend Java test files and 22 frontend test files. The test-only backend
resource configuration, frontend test configuration, support package,
commands and dependencies were removed too.
CI still compiles, lints, type-checks and builds the applications. AI-SDLC,
CI-health and evaluation tests remain in the repository scripts job. Product
behavior no longer has automated regression coverage.

## AI SDLC workflow coverage (authorized 2026-12-05)

The owner authorized the AI SDLC workflow regression cases after the
plain-English explanation. Custom PR review-gate cases were removed on
2026-12-11 at the owner's request. Product application tests were removed on
2026-12-16. Workflow tests in this section remain active.

| Cases         | Public interface and coverage                                                                                                                                                                       |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI-SDLC-01    | `workflow-gates.test.mjs`: missing/draft/closed/superseded records, human acceptance and assistant rejection.                                                                                       |
| AI-SDLC-02–05 | `policy-hook.test.mjs`: native/MCP/patch payloads, explicit error denials, credential-path checks including symlinks and hard links, protected Git and merge policy. No forbidden command executes. |
| AI-SDLC-06    | `codex-hook-handlers.test.mjs`: Codex PreToolUse/PostToolUse registration, supported frontend formatting, unsupported tool/event isolation and formatter failure.                                   |
| AI-SDLC-07    | `format-and-evals.test.mjs`: changed regular paths, spaces/options, exclusions, deletion/symlinks, committed base and formatter failure.                                                            |
| AI-SDLC-08    | `format-and-evals.test.mjs`: clone isolation, cleanup after provider outcomes, caller edits/ignored files, removed remotes and missing offline dependencies.                                        |
| AI-SDLC-09    | `format-and-evals.test.mjs`: deprecated provider flags fail without invoking Codex; the runner records sandbox and isolation settings in its executable-double check.                               |

Run `node --test scripts/ai-sdlc/*.test.mjs`. These public CLI tests use
synthetic files and external executable doubles. They do not prove native
hook interception, real provider execution or live GitHub enforcement.
