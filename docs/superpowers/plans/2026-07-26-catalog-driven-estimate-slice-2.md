# Catalog-Driven Budget Estimate — Slice 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make uncatalogued scope visible, countable, and resolvable, and block estimate acceptance while any of it is unresolved.

**Architecture:** An uncatalogued item gains a stable id and a resolution state. The planner resolves each one by mapping it to a catalog service the model missed, or accepting it as a one-off plan-local service with an explicit lane and capability. Until every item is resolved the estimate cannot be accepted, so no unresolved gap can reach the client approval package. Resolved items stay in the uncatalogued list as an audit record; they become real budget lines at import (slice 5).

**Tech Stack:** Java 21 / Spring Boot 4, Jackson 3, Gradle; Next.js/React + TanStack Query.

**Spec:** `docs/product/catalog-driven-budget-and-services.md` §3. **ADR:** ADR-019.

## Global Constraints

- **Testing (CLAUDE.md overrides the TDD default):** do not write new tests. Implement, keep the existing suite green, log candidates in `.ai/state/awaiting-tests.md`.
- Jackson 3 (`tools.jackson.databind`). Frontend calls go through `HttpAdapter` service wrappers, never raw `fetch`. No arbitrary Tailwind values — token utilities only.
- Verify before each commit: `cd server && ./gradlew check`; for frontend tasks also `cd client && pnpm run lint && pnpm run typecheck && pnpm run test`.
- Commit `type(scope): imperative summary` + why-body. No assistant byline. Do not push.

## Defect this slice must fix

Slice 1 moved unrecognised lines out of `draft.lines()` into `draft.uncatalogued()`, but `BudgetEstimateAnalyzer.estimatedTotal` sums only `lines`, and `ContingencyCalculator.enforceFloor` derives its base only from `lines`. **Uncatalogued money is currently absent from the estimated total and from the contingency base** — the exact silent under-costing §3 exists to prevent. Task 1 fixes both.

---

### Task 1: Resolution model, and count the money

**Files:**
- Create: `server/src/main/java/org/i19n/eventorch/modules/event/planning/domain/enums/UncataloguedResolution.java`
- Modify: `.../planning/application/extraction/model/BudgetEstimateDraft.java`
- Modify: `.../planning/application/extraction/BudgetEstimateAnalyzer.java:73-81`
- Modify: `.../planning/application/extraction/ContingencyCalculator.java:73-77`

**Interfaces:**
- Produces: `UncataloguedResolution{UNRESOLVED, MAPPED, ONE_OFF}`; `UncataloguedItem(String id, String label, BigDecimal estimatedAmount, String rationale, String justifyingSection, UncataloguedResolution resolution, String mappedSlug, String oneOffWorkstream, EventCapability oneOffCapability)`; `UncataloguedItem.isResolved()`.

- [ ] **Step 1: Add the resolution enum**

```java
package org.i19n.eventorch.modules.event.planning.domain.enums;

/** How a planner disposed of scope the catalog had no service for. */
public enum UncataloguedResolution {
    /** Still needs a decision. Blocks estimate acceptance. */
    UNRESOLVED,
    /** Mapped onto a catalog service the model failed to select. */
    MAPPED,
    /** Accepted as a plan-local service for this event only. */
    ONE_OFF
}
```

- [ ] **Step 2: Extend UncataloguedItem**

Replace the record in `BudgetEstimateDraft`:

```java
    /**
     * Scope with no catalog service to fund it.
     *
     * <p>Carries its own resolution rather than being converted into a line on
     * resolution: the record of what the catalog was missing, and what the
     * planner decided about it, is the signal that tells us which services the
     * catalog should grow (slice 4's promotion path). It becomes a real budget
     * line at import.
     */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record UncataloguedItem(
            String id,
            String label,
            BigDecimal estimatedAmount,
            String rationale,
            String justifyingSection,
            UncataloguedResolution resolution,
            /** Set when {@code resolution} is MAPPED. */
            String mappedSlug,
            /** Set when {@code resolution} is ONE_OFF — a one-off is never less structured than a catalog service, only less reusable. */
            String oneOffWorkstream,
            EventCapability oneOffCapability) {

        public UncataloguedItem {
            resolution = resolution != null ? resolution : UncataloguedResolution.UNRESOLVED;
        }

        public boolean isResolved() {
            return resolution != UncataloguedResolution.UNRESOLVED;
        }
    }
```

Add `import org.i19n.eventorch.modules.event.planning.domain.enums.UncataloguedResolution;`.

- [ ] **Step 3: Count uncatalogued money in the estimated total**

In `BudgetEstimateAnalyzer`:

```java
    /**
     * Every figure the estimate carries, including scope the catalog has no
     * service for.
     *
     * Uncatalogued money is real spend the event needs — leaving it out would
     * under-report the estimate, which is more dangerous than reporting it
     * untidily. It counts from the moment it is identified, not from the moment
     * it is resolved.
     */
    private BigDecimal estimatedTotal(BudgetEstimateDraft draft) {
        BigDecimal total = BigDecimal.ZERO;
        for (BudgetEstimateDraft.EstimateLine line : draft.lines()) {
            if (line != null && line.estimatedAmount() != null) {
                total = total.add(line.estimatedAmount());
            }
        }
        for (BudgetEstimateDraft.UncataloguedItem item : draft.uncatalogued()) {
            if (item != null && item.estimatedAmount() != null) {
                total = total.add(item.estimatedAmount());
            }
        }
        return total.setScale(2, RoundingMode.HALF_UP);
    }
```

- [ ] **Step 4: Include it in the contingency base**

In `ContingencyCalculator.enforceFloor`, after the existing `subtotal` computation:

```java
        BigDecimal subtotal = regularLines.stream()
            .map(BudgetEstimateDraft.EstimateLine::estimatedAmount)
            .filter(amount -> amount != null)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        // Uncatalogued scope is direct cost too. Excluding it would under-fund
        // the reserve, and would make contingency jump the moment a planner
        // resolved an item — the figure must not depend on how far through
        // resolution they happen to be.
        subtotal = subtotal.add(draft.uncatalogued().stream()
            .map(BudgetEstimateDraft.UncataloguedItem::estimatedAmount)
            .filter(amount -> amount != null)
            .reduce(BigDecimal.ZERO, BigDecimal::add));
```

- [ ] **Step 5: Fix construction sites**

Run `cd server && ./gradlew compileJava compileTestJava -q`. `BudgetEstimateAi.parse` and `BudgetEstimateService.canonicalise` construct `UncataloguedItem`. Give both `null` id (Task 2 assigns it), `UncataloguedResolution.UNRESOLVED`, and `null` for the three resolution fields.

- [ ] **Step 6: Verify and commit**

Run: `cd server && ./gradlew check` — expect BUILD SUCCESSFUL.

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/planning/domain/enums/UncataloguedResolution.java \
        server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/
git commit -m "fix(budget): count uncatalogued scope in the estimate total

Slice 1 moved unrecognised lines out of lines[] into uncatalogued[], but the
analyzer summed only lines and the contingency floor derived its base only
from lines. Scope the catalog could not represent was therefore absent from
the estimated total and from the reserve -- the silent under-costing the
design names as its one real failure mode.

It now counts from the moment it is identified rather than the moment it is
resolved, so the total does not depend on how far through resolution a
planner happens to be. Items also carry a resolution state, which the
acceptance gate reads."
```

---

### Task 2: Resolve and gate

**Files:**
- Modify: `.../planning/application/BudgetEstimateService.java`

**Interfaces:**
- Consumes: `UncataloguedResolution`, `UncataloguedItem` from Task 1.
- Produces: `public BudgetEstimateView resolveUncatalogued(UUID eventId, String itemId, UncataloguedResolution resolution, String mappedSlug, String oneOffWorkstream, EventCapability oneOffCapability)`.

- [ ] **Step 1: Assign ids in canonicalise**

Every uncatalogued item needs a stable handle for the resolve endpoint. `canonicalise` is the single choke point — items arrive there both from `parse` and from failed lines. In `canonicalise`, replace the passthrough `new ArrayList<>(draft.uncatalogued())` and the item built from a failed line so both go through:

```java
    /** Gives an item a stable handle, preserving one it already has. */
    private BudgetEstimateDraft.UncataloguedItem withId(BudgetEstimateDraft.UncataloguedItem item) {
        return item.id() != null ? item : new BudgetEstimateDraft.UncataloguedItem(
            UUID.randomUUID().toString(), item.label(), item.estimatedAmount(),
            item.rationale(), item.justifyingSection(), item.resolution(),
            item.mappedSlug(), item.oneOffWorkstream(), item.oneOffCapability());
    }
```

Apply it to the seed list and to each item added from a failed line.

- [ ] **Step 2: Add the resolve operation**

```java
    /**
     * Records what the planner decided about scope the catalog could not
     * represent. Mapping points it at a service the model missed; a one-off
     * accepts it for this event with an explicit lane and heading, so it is
     * never less structured than a catalog service — only less reusable.
     */
    @Transactional
    public BudgetEstimateView resolveUncatalogued(
            UUID eventId, String itemId, UncataloguedResolution resolution,
            String mappedSlug, String oneOffWorkstream, EventCapability oneOffCapability) {
        conceptBaselineService.requireEditableEvent(eventId);
        UUID planId = resolvePlanId(eventId);
        BudgetEstimate estimate = estimatePort.findByPlanId(planId)
            .orElseThrow(() -> new NoSuchElementException("No budget estimate found for this event."));
        if (resolution == null || resolution == UncataloguedResolution.UNRESOLVED) {
            throw new IllegalArgumentException("Choose how to resolve this item.");
        }
        String subtypeName = subtypeNameFor(planId);
        if (resolution == UncataloguedResolution.MAPPED) {
            if (mappedSlug == null || !catalogSlugs(subtypeName).contains(mappedSlug)) {
                throw new IllegalArgumentException(
                    "\"" + mappedSlug + "\" is not a service in this event type's catalog.");
            }
        } else if (oneOffWorkstream == null || oneOffWorkstream.isBlank() || oneOffCapability == null) {
            throw new IllegalArgumentException(
                "A one-off service needs a workstream and a cost heading, so its money has an accountable owner.");
        }

        BudgetEstimateDocument document = deserialize(estimate.getDraftJson());
        BudgetEstimateDraft draft = document != null ? document.draft() : BudgetEstimateDraft.empty();
        boolean found = false;
        List<BudgetEstimateDraft.UncataloguedItem> updated = new ArrayList<>();
        for (BudgetEstimateDraft.UncataloguedItem item : draft.uncatalogued()) {
            if (!java.util.Objects.equals(item.id(), itemId)) {
                updated.add(item);
                continue;
            }
            found = true;
            updated.add(new BudgetEstimateDraft.UncataloguedItem(
                item.id(), item.label(), item.estimatedAmount(), item.rationale(),
                item.justifyingSection(), resolution,
                resolution == UncataloguedResolution.MAPPED ? mappedSlug : null,
                resolution == UncataloguedResolution.ONE_OFF ? oneOffWorkstream : null,
                resolution == UncataloguedResolution.ONE_OFF ? oneOffCapability : null));
        }
        if (!found) {
            throw new NoSuchElementException("No uncatalogued item with id " + itemId);
        }

        BudgetEstimateDraft resolved = new BudgetEstimateDraft(
            draft.lines(), draft.assumptions(), draft.factorsConsidered(),
            draft.overallConfidence(), draft.currency(), List.copyOf(updated));
        EventBudget givenBudget = budgetService.getBudget(eventId).budget();
        BudgetEstimateAnalysis analysis = analyzer.analyze(resolved, givenBudget);
        estimate.setDraftJson(serialize(new BudgetEstimateDocument(resolved, analysis)));
        estimate.setStatus(BudgetEstimateStatus.DRAFT);
        Instant currentUobUpdatedAt = briefUnderstandingService
            .currentDraftUpdatedAt(planId).orElse(null);
        return toView(estimatePort.save(estimate), givenBudget, currentUobUpdatedAt);
    }

    /** The subtype whose catalog this plan draws from. */
    private String subtypeNameFor(UUID planId) {
        return estimatePort.findByPlanId(planId)
            .flatMap(e -> planRepository.findById(planId))
            .map(p -> p.getPrimarySubtype() != null ? p.getPrimarySubtype().name() : null)
            .orElse(null);
    }
```

If `planRepository.findById` does not exist, resolve the plan via the existing `requirePlan(eventId)` helper instead and read its subtype — check with `grep -n "findById\|requirePlan" server/src/main/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateService.java` and use whichever is already there.

Add imports: `UncataloguedResolution`, `EventCapability`.

- [ ] **Step 3: Gate acceptance**

At the top of `approveEstimate`, after loading the estimate and before snapshotting:

```java
        BudgetEstimateDocument pending = deserialize(estimate.getDraftJson());
        long unresolved = pending == null ? 0 : pending.draft().uncatalogued().stream()
            .filter(item -> !item.isResolved())
            .count();
        if (unresolved > 0) {
            throw new IllegalStateException(unresolved
                + " item(s) of scope have no catalog service yet. Map each one to a service or accept it "
                + "as a one-off before accepting the estimate — an unresolved gap must not reach the client.");
        }
```

- [ ] **Step 4: Verify and commit**

Run: `cd server && ./gradlew check`.

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateService.java
git commit -m "feat(budget): let planners resolve uncatalogued scope, and gate acceptance on it

Scope the catalog cannot represent is now resolvable -- mapped onto a service
the model missed, or accepted as a one-off for this event with an explicit
workstream and cost heading so its money still has an accountable owner.

Acceptance is blocked while any item is unresolved. An unresolved gap means
the event is costed for work nothing on the plan will deliver, and the
estimate is what reaches the client approval package -- so the gap has to be
closed before it can travel."
```

---

### Task 3: Endpoint

**Files:**
- Modify: `.../planning/interfaces/BudgetEstimateController.java`

- [ ] **Step 1: Add the resolve endpoint**

```java
    @PostMapping("/uncatalogued/{itemId}/resolve")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BudgetEstimateResponse>> resolveUncatalogued(
        @PathVariable String eventId,
        @PathVariable String itemId,
        @RequestBody ResolveUncataloguedRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(BudgetEstimateResponse.from(
            budgetEstimateService.resolveUncatalogued(
                eventIdResolver.resolve(eventId), itemId,
                request.resolution(), request.mappedSlug(),
                request.oneOffWorkstream(), request.oneOffCapability()))));
    }

    /** How the planner disposed of one uncatalogued item. */
    public record ResolveUncataloguedRequest(
        UncataloguedResolution resolution,
        String mappedSlug,
        String oneOffWorkstream,
        EventCapability oneOffCapability
    ) {}
```

Add imports for `UncataloguedResolution` and `EventCapability`.

- [ ] **Step 2: Expose the draft's uncatalogued items**

`BudgetEstimateResponse` returns `view.draft()`, and `BudgetEstimateDraft` already carries `uncatalogued`, so the items serialise without further change. Confirm with `grep -n "draft" server/src/main/java/org/i19n/eventorch/modules/event/planning/interfaces/dto/BudgetEstimateResponse.java` — if the DTO projects individual fields rather than passing the draft through, add `uncatalogued` explicitly.

- [ ] **Step 3: Verify and commit**

Run: `cd server && ./gradlew check`.

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/planning/interfaces/BudgetEstimateController.java
git commit -m "feat(budget): expose uncatalogued scope resolution over HTTP"
```

---

### Task 4: Frontend contract

**Files:**
- Modify: `client/apps/eventorch-app/src/modules/events/types/budget-estimate.ts`
- Modify: `.../services/budget-estimate.service.ts`
- Modify: `.../hooks/use-budget-estimate.ts`

- [ ] **Step 1: Types**

```ts
export type UncataloguedResolution = "UNRESOLVED" | "MAPPED" | "ONE_OFF";

/** Scope the catalog had no service for, and what the planner decided about it. */
export interface UncataloguedItem {
  readonly id: string;
  readonly label: string;
  readonly estimatedAmount: number | null;
  readonly rationale: string | null;
  readonly justifyingSection: string | null;
  readonly resolution: UncataloguedResolution;
  readonly mappedSlug: string | null;
  readonly oneOffWorkstream: string | null;
  readonly oneOffCapability: EventCapability | null;
}

export interface ResolveUncataloguedPayload {
  readonly resolution: Exclude<UncataloguedResolution, "UNRESOLVED">;
  readonly mappedSlug?: string | null;
  readonly oneOffWorkstream?: string | null;
  readonly oneOffCapability?: EventCapability | null;
}
```

Add to `BudgetEstimateDraft`: `readonly uncatalogued: readonly UncataloguedItem[];`
Add to `BudgetEstimateLine`: `readonly catalogServiceSlug: string | null;` and `readonly justifyingSection: string | null;` (slice 1 added these server-side; the TS type never caught up).

- [ ] **Step 2: Service method**

```ts
  async resolveUncatalogued(
    eventId: string,
    itemId: string,
    payload: ResolveUncataloguedPayload,
  ): Promise<BudgetEstimateResponse> {
    const response = await this.http.post<ApiResponse<BudgetEstimateResponse>>(
      `/api/v1/planning/events/${eventId}/budget/estimate/uncatalogued/${itemId}/resolve`,
      payload,
    );
    return unwrap(response?.data, "Unable to resolve the uncatalogued item.");
  }
```

- [ ] **Step 3: Hook**

```ts
export function useResolveUncatalogued(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, variables: { itemId: string; payload: ResolveUncataloguedPayload }) =>
      service.resolveUncatalogued(eventId!, variables.itemId, variables.payload),
    { onSuccess: () => invalidateEstimate(queryClient) },
  );
}
```

- [ ] **Step 4: Verify and commit**

Run: `cd client && pnpm run typecheck && pnpm run lint`.

```bash
git add client/apps/eventorch-app/src/modules/events/types/budget-estimate.ts \
        client/apps/eventorch-app/src/modules/events/services/budget-estimate.service.ts \
        client/apps/eventorch-app/src/modules/events/hooks/use-budget-estimate.ts
git commit -m "feat(budget): add the uncatalogued resolution contract to the client"
```

---

### Task 5: Uncatalogued panel and gated acceptance

**Files:**
- Create: `client/apps/eventorch-app/src/modules/events/_views/coordination/budget-builder/uncatalogued-scope-panel.tsx`
- Modify: `.../budget-builder/budget-estimate-panel.tsx`
- Modify: `.../_views/concept/concept-budget-estimate.tsx`

**Interfaces:**
- Produces: `UncataloguedScopePanel({ items, currency, catalogServices, onResolve, isResolving })`.

- [ ] **Step 1: Build the panel**

A new file (the estimate panel is already ~380 lines). Renders each item with its amount and justifying section, an unresolved-count warning, and per-item controls: a `Select` of catalog services to map to, or an "Accept as one-off" control that requires a workstream and capability. Compose only from `@eventorch/ui` primitives (`Badge`, `Button`, `Select`, `Input`) and token utilities — no arbitrary Tailwind values. Resolved items render their decision rather than the controls.

Props are all passed in — the panel owns no data fetching, so it stays reusable per the component rules.

- [ ] **Step 2: Wire it into the estimate panel**

Render `<UncataloguedScopePanel>` above the action row when `draft.uncatalogued.length > 0`. Compute `const unresolvedCount = draft.uncatalogued.filter(i => i.resolution === "UNRESOLVED").length;` and disable **Accept estimate** while it is non-zero, with the reason shown beside the button rather than only as a tooltip:

```tsx
              <Button
                variant="primary"
                size="sm"
                disabled={isApproving || unresolvedCount > 0}
                onClick={onApprove}
              >
                {isApproving ? "Accepting…" : "Accept estimate"}
              </Button>
              {unresolvedCount > 0 ? (
                <span className="text-xs text-warning">
                  {unresolvedCount} item{unresolvedCount > 1 ? "s" : ""} of scope still
                  need a service before this can be accepted.
                </span>
              ) : null}
```

The button is disabled as an affordance; the server gate in Task 2 is the actual guarantee.

- [ ] **Step 3: Supply the catalog list and the resolve handler**

`ConceptBudgetEstimate` passes `onResolve` from `useResolveUncatalogued`. The mapping dropdown needs the catalog services available for this event — reuse `useWorkstreams(planId)` for the one-off workstream picker, and derive mappable services from the estimate's own draft plus the workstream list. If no existing hook exposes the catalog service list to the client, restrict slice 2's map dropdown to services already on the estimate and note the limitation in `awaiting-tests.md`; a dedicated catalog endpoint is slice 4's concern.

- [ ] **Step 4: Verify in a browser**

Per CLAUDE.md, frontend changes must be verified in a real browser. Use the `run-eventorch-app` skill's driver against the already-running dev servers. Confirm: the panel renders, Accept is disabled with the reason visible, resolving an item re-enables it.

- [ ] **Step 5: Verify and commit**

Run: `cd client && pnpm run lint && pnpm run typecheck && pnpm run test && pnpm run build`.

```bash
git add client/apps/eventorch-app/src/modules/events/_views/
git commit -m "feat(budget): surface uncatalogued scope and gate acceptance on it

Uncatalogued scope was carried but invisible, so a planner could accept an
estimate whose total included money no service on the plan would deliver.
Each item now shows its amount and the brief section that called for it, with
map and one-off resolutions inline, and Accept is disabled while any remain.
The server gate is the guarantee; the disabled button is the affordance."
```

---

### Task 6: Record

- [ ] **Step 1: Log test candidates** in `.ai/state/awaiting-tests.md`: uncatalogued money counted in `estimatedTotal` and in the contingency base; `resolveUncatalogued` rejects an unknown slug, a one-off missing lane/capability, and an unknown item id; `approveEstimate` throws while any item is unresolved and succeeds once all are; the panel disables Accept on unresolved count.

- [ ] **Step 2: Update** `.ai/state/current-feature.md` and `last-output.md` — what slice 2 shipped, the slice-1 under-reporting defect it fixed, and what remains (3–6).

- [ ] **Step 3: Commit** `docs(state): record catalog-driven estimate slice 2`.

## Self-Review

**Spec §3 coverage:** itemised holding line → Task 5; map resolution → Tasks 2–5; one-off with lane and capability → Task 2 validation + Task 5 controls; acceptance gate → Task 2 Step 3 (server) and Task 5 Step 2 (affordance); money never lost → Task 1. Promotion to catalog is explicitly slice 4, not a gap.

**Type consistency:** `UncataloguedResolution` values identical across Java enum, controller record, and the TS union. `UncataloguedItem` field order matches between the Java record and every construction site in Tasks 1–2. `resolveUncatalogued` signature identical in Tasks 2, 3, 4.

**Known risk:** Task 5 Step 3 depends on how the client can enumerate catalog services; the plan names the fallback rather than assuming an endpoint exists.
