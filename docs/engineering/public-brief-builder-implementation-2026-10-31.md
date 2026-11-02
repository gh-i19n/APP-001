# Public Brief Builder implementation

Date: 31 October 2026. Branch: `vendor-portal`.

Handoff correction (1 November 2026): direct structured mapping and its special inference/provenance policy below are historical. The current handoff exports the chosen revision as DOCX, submits it to ordinary durable file intake, uses the same extraction/classification/normalization/compiler/publication path as manual uploads, and opens Concept / Brief after ready analysis. Legacy saved sources use that engine on explicit retry; published Understanding is not silently replaced. See [ADR-033](../adr/ADR-033-unified-brief-understanding-intake.md) and [the correction review](brief-builder-intake-subsystem-review-2026-11-01.md). This correction has static verification only; the older runtime evidence below does not validate the corrected flow.

## Delivered journey

Home page update (31 October 2026): `/` now serves the existing public Brief Builder page and its metadata. `/brief-builder` remains available. This supersedes the review's initial decision to keep `/` pointing to the event catalog.

`/brief-builder` accepts an event description without authentication. The author can generate a draft or start from a manual template, edit four chapters, adopt suggestions, request refinements, compare and apply or dismiss proposals, restore a saved revision, cancel generation, delete a draft, and copy or export TXT/PDF/DOCX. Saved revisions survive refresh in the same browser.

Supported corporate briefs can continue through login or registration, select an authorized planner workspace, and explicitly create an event from the selected saved revision. No event is created by a GET or by generation. Other event types remain editable and exportable. Structured import retains the generated source, origin/disposition metadata, assumptions, and ordinary planner/client confirmation requirements.

The login session metadata parser also needed a focused correction: signed metadata uses a dot delimiter. Its previous delimiter was a source import path, which prevented valid sessions from being restored.

## Boundaries and contracts

- Public browser routes: `/brief-builder` and `/brief-builder/{draftId}`.
- Same-origin BFF: `/api/brief-builder/session`, `/drafts`, `/drafts/{id}`, generation/cancel/dismiss/export subroutes, `/imports` and `/imports/{id}`.
- Public backend: `/api/v1/public/brief-drafts/session`, collection/item routes and the same draft operations.
- Authenticated backend: `POST /api/v1/brief-draft-imports`, `GET /api/v1/brief-draft-imports/{id}`.
- Canonical contract: `client/packages/api/src/contracts/brief-authoring.ts` and backend `BriefContent` / `BriefField`.
- Persistence: Flyway V179; separate public sessions, drafts, revisions, attempts, usage and conversion tables. Generated source snapshots and field provenance extend existing event records.
- Error statuses: 400 invalid/unsupported, 401 missing planner authentication, 403 forbidden workspace or origin, 404 unavailable capability/draft, 409 stale/conflicting operation, 410 expired/deleted draft or expired guest session (distinct codes), 413 oversized body, 429 quota, 503 provider/service unavailable.

## Capacity, retention and recovery

Generation defaults to 10 attempts per browser session per database day, 100 globally. Configure `eventorch.brief-builder.session-daily-limit` and `eventorch.brief-builder.global-daily-limit` for the intended deployment. Limits count accepted attempts even if cancelled, failed or subsequently deleted. A session is additionally bounded to 20 new drafts and 100 exports per day; global defaults are 200 new drafts and 1,000 exports. A draft permits 100 saved revisions.

Bootstrap is bounded to 100 sessions per remote address and 2,000 globally over a rolling day. With the same-origin BFF, the backend address may be the BFF's address: do not assume this is individual end-user IP protection. Global and session quotas are the application cost ceiling; a production edge can enforce additional trusted client limits without trusting arbitrary forwarded headers.

The worker uses a separate single-thread slot per process, a database ceiling of two active provider calls, a 90-second request limit, a 128 KiB response bound, and a three-minute durable lease. Interrupted leases become retryable. Application attempts log identifiers, provider, duration and safe failure code; prompts, outputs, capabilities and credentials are not logged.

The BFF and public backend bound request bodies to 400,000 bytes; user descriptions/refinement requests are at most 4,000 characters and fields at most 2,000. Typed dates, timezones, amounts, currency and counts are validated before accepted values enter planning. Authored unknown timezones are not inferred from a country, and an end date alone is not projected as a start date.

Guest access expires after seven days. Converted guest copies expire within one day. Cleanup runs hourly; deletion immediately denies access and removes saved revisions, with remaining attempt content purged by cleanup. Tenant source evidence and authorized conversion resolution survive guest expiry. Generation can be disabled by selecting `eventorch.brief-builder.ai.provider=noop`; editing/export and manual templates remain available.

Provider selection defaults to the configured plan-agent provider and can be overridden with `eventorch.brief-builder.ai.provider` and `.model`. Supported adapters are OpenAI-compatible OpenAI/OpenRouter/DeepSeek and Anthropic. Existing provider credential properties are reused; no new secret belongs in source control.

For uncertain event creation, the client resolves the conversion before retrying. The server binds a draft to one event and rejects another revision or unauthorized actor/workspace. A failed intake leaves an event/source available through existing progress and retry UI.

## Verification evidence

Local PostgreSQL validated all 179 migrations. Java compilation passed. Frontend lint passed across all 11 workspaces, and UI/API typechecks passed. Full frontend typecheck/build remain blocked by existing collaboration test exports, package test fixtures and an invalid `health === "status"` comparison in the untouched delivery package dialog. Full UI tests report the existing FactPanel minimum-height expectation and Gantt weekend-tick failures. No tests were added or edited, following repository policy.

The backend suite ran 241 tests with 67 failures. An isolated `git archive HEAD` baseline ran the same suite: the exact 67 failing test names matched, with no added failures. This establishes the baseline for the executed suite; it does not supply automated coverage for this new workflow.

Browser verification used a separate headless browser and a controlled local verification organization, with outgoing email disabled. Actual DeepSeek generation produced corporate and wedding briefs. Verified: public authoring, source labels and unknown fields, editing/saving, TXT/DOCX/PDF response signatures, stale-write rejection, private-capability isolation, anonymous import rejection, login/registration continuation, corporate structured import, downloadable GENERATED source, and repeated import resolving the same event. Social-event import was rejected by the server. Final checks also verified refinement preview leaves the saved revision unchanged, explicit apply creates a revision, adoption retains AI origin, dismiss keeps the revision, restore appends history, and cancelled generation cannot publish later. Typed invalid dates/oversized budgets returned 400; cross-origin mutations returned 403; oversized BFF and direct backend requests returned 413. A country and end-date-only import kept timezone/start/end dates null and retained the end date as an open assumption. Imported fields were IMPORTED / PROVISIONAL with origin/disposition, and Brief Understanding stayed DRAFT. At 320px the page had no horizontal overflow and all four chapter tabs were visible; desktop and mobile screenshots were inspected. A fresh stable-service editor navigation had zero browser console errors after correcting absent conversion responses to return null. Deleting one guest draft returned 204, subsequent access returned 410, and another draft remained accessible (200); individual draft expiry does not clear the shared browser capability. The imported Understanding had no confirmed chapters or confirmed timestamp.

During local compilation, Spring DevTools restarts caused temporary service/polling errors. The final local backend was restarted with DevTools restart disabled for stable verification; this was a process setting, not a deployment configuration change. Deliberate negative requests also produced expected browser network errors. These are distinguished from stable-service checks; the whole browser session is not represented as error-free.

## Operational scope

This is a local implementation and verification record. No deployment, production credential change, real client invitation, booking, payment, or release approval was performed. Existing unrelated work was preserved. See [ADR-030](../adr/ADR-030-public-brief-authoring-and-structured-handoff.md) for the architecture decision and [the review](public-brief-builder-subsystem-review-2026-10-31.md) for the original workflow analysis.
