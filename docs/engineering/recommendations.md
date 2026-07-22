# Recommendations

A prioritized, file-referenced improvement list. These are presented as the honest next-step backlog a senior engineer would propose after this audit — not criticism of the existing work, and not a plan to be executed automatically. Some items were flagged by the project's own `.ai/memory/known-issues.md` and remain open; others were found fresh during this audit. Where an older known-issue appears to already be resolved in the current codebase, that's noted rather than repeated as still-open.

Verified against source as of this audit (2026-07-21) on the `re-design` branch, including uncommitted work in progress.

---

## High priority

**Re-enable CI.** `.github/workflows/ci.yml` exists but is entirely commented out — every line, not just a header note. There is currently no automated build/test gate on any PR or push to `main`. This is the single highest-leverage fix on this list: everything else on this backlog (fixing failing tests, enforcing lint/style rules) has no teeth without it.

**Fix the failing backend integration tests.** `known-issues.md` records ~30/111 backend tests failing to load the Spring context after an SMTP→Resend email refactor left a missing `EmailDeliveryPort` test bean, plus an H2 test-datasource schema-creation gap. Worth confirming the current failure count directly (`./gradlew test` or equivalent) before scoping the fix, since some backend debt already appears resolved since that note was written (see below).

**Add server-side auth middleware to the Next.js dashboard.** Per `known-issues.md`, route protection on `app/(dashboard)/**` is currently client-side only, which both risks a flash of protected UI before redirect and means the protection is bypassable at the network level. Next.js middleware (`middleware.ts`) checking the session cookie/token before rendering is the standard fix.

**Close the remaining method-level `@PreAuthorize` gaps.** `known-issues.md` flags that tenant isolation currently rests entirely on `TenantContext`/`TenantFilter` in a few places rather than being reinforced with explicit `@PreAuthorize` at the method level. Given how well-designed `EventPermissions` already is (see [`architecture/backend-architecture.md`](./architecture/backend-architecture.md)), this is a matter of applying the existing pattern more completely, not designing a new one.

---

## Medium priority

**Consolidate the three event-module form-validation approaches.** The `events` module currently has three independent validation systems: `zod` schemas resolved through `react-hook-form` (`schemas.ts`), a separate hand-rolled declarative field-metadata system (`form-schemas.ts`, driving field order/labels/options for `create-event-form.tsx`), and a third fully custom validator for dynamic clarification-answer fields (`_views/planning/resolution-schema.ts`). The third one may be justified — its field shapes are genuinely server-driven and dynamic, unlike the other two — but the first two doing overlapping jobs for the same form is worth a design review to pick one pattern for static, known-shape forms.

**Fix the Tailwind arbitrary-value violations in `event-sidebar.tsx`.** `CLAUDE.md` prohibits raw `px`/`rem`/`rgba` values in favor of token-backed utilities, and grants standing permission to fix violations on sight. `src/modules/events/_views/dashboards/shared/event-sidebar.tsx` currently has the highest concentration found in the app — `text-[0.84375rem]`, `bg-[rgba(217,119,87,0.22)]`, `gap-[9px]`, `size-[1.625rem]`, `rounded-[7px]`, `text-[15px]`, `text-[16px]`, `mb-[7px]`, `border-[rgba(240,237,229,0.12)]`, and more across a handful of lines. These read like literal-value ports from a design mockup that were never mapped back to the design-token scale — worth checking whether the intended token values already exist before hand-picking new ones.

**Replace the raw `<input>`/`<button>` in `event-list.tsx` with `@eventorch/ui` primitives.** The search box (`type="search"`, line 176) and the stage-filter pills (`<button>`, line 184) bypass the shared component library, contrary to the component-architecture rule in `CLAUDE.md` that all UI must be grounded in `@eventorch/ui`. The package already has the pieces needed (`Input`/`search-input` under `lib/inputs/`, `Toggle`/`ToggleGroup` under `components/`).

**Dedupe the `statusPill` map and the duplicate `icons/` folder.** The same status-to-class-name object literal is defined verbatim in both `event-list.tsx` and `event-list-columns.tsx` — a straightforward extraction into a shared constant. Separately, `client/packages/ui/src/lib/icons/` and `client/packages/ui/src/lib/utils/icons/` contain near-identical file sets (`iconsax.ts`, `lucide.ts`, `registry.ts`, `types.ts`, `icon.tsx`) — worth confirming which one is actually imported across the app and removing the other rather than leaving two icon registries to drift apart.

---

## Lower priority

**Add test coverage for the catalog widgets and collaboration/portfolio layer.** `needs-attention-widget.tsx`, `open-items-widget.tsx`, `event-list.tsx`, and the `collaboration.service.ts`/`use-collaboration.ts` hook layer currently have no dedicated tests, despite `needs-attention-widget.tsx` containing genuinely non-trivial signal-aggregation logic (four independent signal sources folded into one prioritized row per event — exactly the kind of logic that benefits most from a unit test, since it's easy to silently break one signal while changing another). The planning module and dashboards already have solid coverage (Vitest, co-located `__tests__/` folders) — this would extend the same pattern.

**Document API versioning posture.** All endpoints are under `/api/v1/...`, but there's no written policy for what happens at `v2` — additive-only within v1, a parallel v2 tree, deprecation windows. Worth a short ADR once the question becomes live rather than before.

**Decide and document a soft-delete policy.** The schema currently relies on hard deletes with cascade (see the V109 story in [`engineering-stories.md`](./engineering-stories.md)); worth an explicit decision on whether any entities (events, in particular) warrant soft-delete/audit-trail retention instead, rather than defaulting to hard-delete by omission.

**Consider idempotency keys on mutating endpoints,** particularly around budget commitments and approval actions, where a retried request from a flaky client connection could otherwise double-submit a financial or approval action.

---

## Notes on scope

- This list intentionally does not include items from `known-issues.md` that this audit found already resolved in the current codebase — e.g., `Event` does carry `@Version` for optimistic locking at the entity level, and `PlanImpactAnalyzer` currently has no repository fields, so the earlier "pure-engine rule violation" note on that class appears stale. Treat `known-issues.md` as a historical log, not a live status board — confirm before acting on any item in it.
- None of the above were implemented as part of this audit. This document is a prioritized starting point for follow-up work, not a changelog.
