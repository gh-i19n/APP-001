# ADR-037: Grounded dependency proposals and explicit review outcomes

## Status

Implemented for static review on 8 November 2026 under the user's request to correct recurring empty and inconsistent dependency generation. Runtime behaviour is not verified. This is not deployment or release approval.

## Context

For Northwind event `79700a2d-d470-4d80-9357-704fdf34f2df`, read-only inspection found an `AI_REVIEW` draft with zero suggestions and no package/service dependency records. Its approved readiness outputs describe useful work but leave many cross-package exchanges implicit. Generation required literal passages at both endpoints, silently excluded unsupported candidates, and stored the same setup status for a populated review and an unexplained empty one. The master plan inferred “links ready” from that status alone. The saved data did not distinguish an empty model response from validation exclusions.

The earlier preparation/delivery correction remains necessary: live recordings and event attendance must not become prerequisites for preparing briefs, permissions or approval routes. The correction here changes how proposals are grounded and reported; it does not restore generic event sequencing or invent dependencies to fill a quota.

## Decision

- Review package and service relationships independently through the same provider-neutral prompt. All four provider gateways consume it.
- Permit a reasoned coordination proposal from complementary supplied scopes, outcomes, briefs or readiness outputs, even when no mandatory order is explicitly stated. Names, dates and shared keywords alone are insufficient.
- Reference each endpoint's actual readiness-output IDs or allowlisted fields (`SCOPE`, `OUTCOME`, `DESCRIPTION`, `COMPLETION_CHECK`). Resolve references against that endpoint on the server and retain the corresponding text. Invalid references cannot borrow evidence from other work. Older quote-based responses remain readable and conservative.
- Inferred relationships start as nonblocking coordination. Mandatory prerequisites require explicit evidence, high confidence, and concrete readiness references at both endpoints. Invalid whole-package sequencing is reduced to a specific coordination handoff rather than asserting finish-to-start order across overlapping preparation windows. Planner review is still required before any graph write.
- Make at most one follow-up provider review when an eligible relationship category has no accepted proposals. Include exclusion feedback and instructions to consider grounded coordination. Never require a minimum number of links. Bound candidates to 50 per response and 100 across both reviews.
- Save counts, exclusion categories, model review summaries, missing-information notes and follow-up availability with the draft. Log event ID and counts only, not raw plan content or provider output. Rejections are visible through optional review details.
- Keep setup lifecycle (`AI_REVIEW`) separate from review outcome (`READY`, `NO_NEW_LINKS`, `NEEDS_CONTEXT`, `VALIDATION_REJECTED`, `INSUFFICIENT_ITEMS`). A read can additionally return `STALE`, `REVIEW_UNAVAILABLE`, `LEGACY_EMPTY`, or `NOT_CHECKED`. An empty result is not proof that an event has no dependencies.
- Compare a fingerprint of the actual candidate details, event dates and saved link versions when publishing and applying a review. Changes to financial workflow versions alone do not invalidate it. Legacy version snapshots remain readable and receive an explicit refresh outcome when outdated.
- Resolve event identity, lock the Coordination plan, then load the application workspace before applying choices. Never apply against a workspace loaded before the serialization lock.
- Use one query identity and one result presentation across master plan, timeline and editor. Nest the review cache under the Coordination workspace so existing workspace invalidations also refresh the review. Preserve selections when the same draft is read again. Refresh stale drafts through an explicit planner action; do not loop generation on unrelated updates.
- Existing saved links and old drafts are not rewritten automatically. “Check again” produces the new review. A planner can deliberately complete a current empty review without adding links; stale or unreadable drafts require a fresh check before applying.

## Consequences

There is no seeded-event special case, deterministic fabricated fallback, new queue, schema migration, or external delivery action. The same rules apply to real and seeded events. AI can still return no grounded proposals; that outcome now carries an explanation and cannot masquerade as ready links.

This supersedes the package-coverage retry policy in ADR-022 where it implies a required package link. It retains the directed graph, cycle protection, tenant authority, preparation timing and reviewed-application boundaries from ADR-010/017/022.

## Verification boundary

The implementation is checked through Java compilation, TypeScript diagnostics, focused lint, formatting and diff inspection. No automated tests, browser actions, or live AI regeneration are performed. Existing unrelated planner test-source type errors remain outside this change. The reported saved draft is preserved; its next explicit regeneration uses the updated contract after the backend serves this build.
