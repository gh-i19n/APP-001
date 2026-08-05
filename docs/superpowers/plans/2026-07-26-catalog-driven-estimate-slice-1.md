# Catalog-Driven Budget Estimate — Slice 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the budget estimate select and price *catalog services* chosen from the Understanding of the Brief, instead of inventing free-text cost lines.

**Architecture:** The AI receives the complete UOB (scope as foundation) plus the catalog of external services available for the event's subtype, and returns catalog slugs with amounts and a rationale citing the UOB section that justifies each. Java canonicalises labels from the catalog and backstops slug validity, so the vocabulary is enforced in code rather than trusted to the model. Scope the catalog cannot represent goes to a separate `uncatalogued` list rather than being force-fitted onto a wrong slug.

**Tech Stack:** Java 21 / Spring Boot 4, Jackson 3 (`tools.jackson.databind`), Gradle.

**Spec:** `docs/product/catalog-driven-budget-and-services.md` (§1 Selection, §2 Estimation). **ADR:** ADR-019 in `.ai/memory/decisions.md`.

## Global Constraints

- **Testing workflow (CLAUDE.md, overrides this skill's TDD default):** Do NOT write new tests during implementation. Implement first; log each test that *would* be written into `.ai/state/awaiting-tests.md` with file, behaviour, and why it matters. Existing tests must stay green. This plan therefore uses *implement → verify existing suite → log → commit*, not red-green-refactor.
- **Jackson 3 only:** `tools.jackson.databind.*`. Never `com.fasterxml.jackson.databind.ObjectMapper`. (The `com.fasterxml.jackson.annotation.*` annotations are fine — already used in `OpenAICorporateEventGateway`.)
- **Layering:** `application/` must not import from `infrastructure/`. `BudgetEstimateAi` lives in `intake/infrastructure/` and is package-private — only gateways use it.
- **Verify before every commit:** `cd server && ./gradlew check`.
- **Commit format:** `type(scope): imperative summary`, blank line, body explaining *why*. No `Co-Authored-By`, no assistant byline.
- **Do not push or open a PR.** Ask the repository owner first, every time.
- **Slice boundary:** unmapped scope is *carried* in slice 1, not gated or surfaced in UI. The acceptance gate and resolution workflow are Slice 2.

## File Structure

| File | Responsibility | Change |
|---|---|---|
| `.../planning/application/extraction/model/BudgetEstimateDraft.java` | Estimate line + draft shape | Modify — add 2 line fields, add `uncatalogued` |
| `.../intake/application/extraction/port/CorporateEventAIPort.java` | AI contract | Modify — additive prompt fields + `CatalogServiceOption` |
| `.../planning/application/BudgetEstimateService.java` | Orchestration, catalog options, Java backstop | Modify |
| `.../intake/infrastructure/BudgetEstimateAi.java` | Shared prompt + schema + parsing | Modify — new prompt, dynamic schema, parse new fields |
| `.../intake/infrastructure/OpenAICorporateEventGateway.java` | Schema-constrained provider | Modify — dynamic schema |
| `.../intake/infrastructure/NoopCorporateEventGateway.java` | Offline deterministic provider (the configured default) | Modify — emit catalog slugs |
| `.../planning/application/extraction/ContingencyCalculator.java` | Contingency reserve | Modify — new record arity |

**Not touched in this slice:** `CorporatePlanGenerationService` (still runs its own selection until Slice 5), `ServiceCondition`/`ENTRY_CONDITIONS`/`resolvedWorkstreams` (retired in Slice 5), all frontend.

---

### Task 1: Extend the estimate model

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/model/BudgetEstimateDraft.java`
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/ContingencyCalculator.java:80-90`

**Interfaces:**
- Produces: `EstimateLine(String label, String scopeReference, EventCapability capabilityType, BigDecimal estimatedAmount, String rationale, String confidence, String catalogServiceSlug, String justifyingSection)`; `BudgetEstimateDraft.uncatalogued()` returning `List<UncataloguedItem>`; `UncataloguedItem(String label, BigDecimal estimatedAmount, String rationale, String justifyingSection)`.

- [ ] **Step 1: Add the two line fields and the uncatalogued list**

In `BudgetEstimateDraft.java`, replace the record header and `EstimateLine`:

```java
@JsonIgnoreProperties(ignoreUnknown = true)
public record BudgetEstimateDraft(
        List<EstimateLine> lines,
        List<String> assumptions,
        List<String> factorsConsidered,
        String overallConfidence,
        String currency,
        /**
         * Scope the catalog has no service for. Kept separate rather than
         * force-fitted onto a near-miss slug: a wrong attribution is harder to
         * see and correct than an explicit gap. Slice 2 surfaces these for
         * planner resolution and blocks acceptance while any remain.
         */
        List<UncataloguedItem> uncatalogued) {

    public BudgetEstimateDraft {
        lines = lines != null ? List.copyOf(lines) : List.of();
        assumptions = assumptions != null ? List.copyOf(assumptions) : List.of();
        factorsConsidered = factorsConsidered != null ? List.copyOf(factorsConsidered) : List.of();
        uncatalogued = uncatalogued != null ? List.copyOf(uncatalogued) : List.of();
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record EstimateLine(
            String label,
            String scopeReference,
            EventCapability capabilityType,
            BigDecimal estimatedAmount,
            String rationale,
            String confidence,
            /**
             * The catalog service this line funds. Null only for the
             * contingency reserve, which is a computed floor rather than a
             * purchased capability.
             */
            String catalogServiceSlug,
            /** The UOB section that justifies this service being on the plan. */
            String justifyingSection) {
    }

    /** Scope with no catalog service to fund it. */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record UncataloguedItem(
            String label,
            BigDecimal estimatedAmount,
            String rationale,
            String justifyingSection) {
    }

    public static BudgetEstimateDraft empty() {
        return new BudgetEstimateDraft(List.of(), List.of(), List.of(), null, null, List.of());
    }
}
```

- [ ] **Step 2: Update ContingencyCalculator for the new arities**

In `ContingencyCalculator.enforceFloor`, the contingency line gains two nulls and the returned draft gains `uncatalogued` passthrough:

```java
        lines.add(new BudgetEstimateDraft.EstimateLine(
            CONTINGENCY_LABEL,
            null,
            EventCapability.RISK_AND_COMPLIANCE,
            contingencyAmount,
            "Reserve of " + effectiveRate.multiply(BigDecimal.valueOf(100)) + "% of direct costs.",
            null,
            null,   // no catalog slug: the reserve is a computed floor, not a purchased service
            null));

        return new BudgetEstimateDraft(
            lines, draft.assumptions(), draft.factorsConsidered(),
            draft.overallConfidence(), draft.currency(), draft.uncatalogued());
```

- [ ] **Step 3: Fix every remaining construction site**

Run: `cd server && ./gradlew compileJava compileTestJava -q`

Expect errors in `BudgetEstimateAi.parse`, `BudgetEstimateService.withEveryLineClassified`, and `NoopCorporateEventGateway`. For each, pass `null` for the two new line fields and `List.of()` / `draft.uncatalogued()` for the draft field — these get their real values in Tasks 4, 6, and 7. In `BudgetEstimateService.withEveryLineClassified`, preserve the new fields when rebuilding a line:

```java
            .map(line -> line.capabilityType() != null ? line : new BudgetEstimateDraft.EstimateLine(
                line.label(),
                line.scopeReference(),
                costCategoryClassifier.classify(line.label()),
                line.estimatedAmount(),
                line.rationale(),
                line.confidence(),
                line.catalogServiceSlug(),
                line.justifyingSection()))
            .toList();
        return new BudgetEstimateDraft(
            classified, draft.assumptions(), draft.factorsConsidered(),
            draft.overallConfidence(), draft.currency(), draft.uncatalogued());
```

- [ ] **Step 4: Verify the suite is green**

Run: `cd server && ./gradlew check`
Expected: BUILD SUCCESSFUL. Existing `BudgetEstimateServiceTest` and `BudgetEstimateBridgeServiceTest` must still pass — they construct `EstimateLine` and will need the two extra `null` arguments.

- [ ] **Step 5: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/model/BudgetEstimateDraft.java \
        server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/ContingencyCalculator.java \
        server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/BudgetEstimateAi.java \
        server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/NoopCorporateEventGateway.java \
        server/src/main/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateService.java \
        server/src/test/java/org/i19n/eventorch/modules/event/planning/application/
git commit -m "feat(budget): give estimate lines a catalog identity

An estimate line carried only a free-text label, so nothing connected it to
the service it was paying for. Lines now carry the catalog service slug they
fund and the UOB section that justified selecting it, and scope the catalog
cannot represent has its own list rather than being force-fitted onto a
near-miss slug. Fields are carried but not yet populated."
```

---

### Task 2: Carry the UOB and the catalog options on the AI prompt

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/port/CorporateEventAIPort.java:86-102`

**Interfaces:**
- Consumes: nothing from Task 1.
- Produces: `BudgetEstimatePrompt` with two additional trailing components — `CorporateEventNormalization understanding` and `List<CatalogServiceOption> catalogServices`; and `CatalogServiceOption(String slug, String displayName, String workstream, String category, String riskIfMissing)`.

- [ ] **Step 1: Extend the prompt record additively**

The existing 15 components stay. `NoopCorporateEventGateway` destructures several of them (`expectedAttendance()`, `venueCity()`, `venueCountry()`, `multiDay()`, `currency()`, `scopeInclusions()`, `scopeDeliverables()`) and is the configured default provider — removing them would break the offline path. Append only:

```java
    record BudgetEstimatePrompt(
        String eventName,
        String eventType,
        String currency,
        Double givenBudgetTotal,
        String venueName,
        String venueCity,
        String venueCountry,
        Integer expectedAttendance,
        String duration,
        boolean multiDay,
        List<String> scopeInclusions,
        List<String> scopeExclusions,
        List<String> scopeDeliverables,
        String programmeFormat,
        List<String> sessions,
        /**
         * The complete Understanding of the Brief. Selection reads scope as the
         * foundation and every other section as corroborating detail, so the
         * whole document travels rather than a flattened projection of it —
         * the previous condition system's core defect was reading three fields
         * and missing the structured sections that held the actual answer.
         */
        CorporateEventNormalization understanding,
        /** The closed vocabulary this event may select from. */
        List<CatalogServiceOption> catalogServices
    ) {}

    /** One external service the estimate may select, as offered to the model. */
    record CatalogServiceOption(
        String slug,
        String displayName,
        String workstream,
        String category,
        String riskIfMissing
    ) {}
```

`CorporateEventNormalization` is already imported in this file. Verify with:

Run: `grep -n "import.*CorporateEventNormalization" server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/port/CorporateEventAIPort.java`

If absent, add `import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;`

- [ ] **Step 2: Fix the single construction site**

`BudgetEstimateService.buildPrompt` returns this record. Append `norm` and `List.of()` as the two new arguments for now — Task 3 supplies the real catalog list:

```java
        return new CorporateEventAIPort.BudgetEstimatePrompt(
            eventName, eventType, currency, givenTotal,
            venueName, venueCity, venueCountry, attendance,
            duration, multiDay,
            inclusions, exclusions, deliverables,
            programmeFormat, sessions,
            norm, List.of()
        );
```

- [ ] **Step 3: Verify**

Run: `cd server && ./gradlew check`
Expected: BUILD SUCCESSFUL.

- [ ] **Step 4: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/port/CorporateEventAIPort.java \
        server/src/main/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateService.java
git commit -m "feat(budget): carry the whole UOB and the catalog on the estimate prompt

Selection needs the Understanding in full, not a flattened projection of it:
the retired condition system read three fields and missed the structured
accommodation, transport, and catering sections that held the real answer.
The catalog travels alongside it so the model selects from a closed
vocabulary instead of inventing one. Added additively -- the offline Noop
provider destructures the existing components."
```

---

### Task 3: Build the catalog options in BudgetEstimateService

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateService.java`

**Interfaces:**
- Consumes: `CatalogServiceOption` from Task 2.
- Produces: `private List<CorporateEventAIPort.CatalogServiceOption> catalogOptions(String subtypeName)`; `private Set<String> catalogSlugs(String subtypeName)` used by Task 7's backstop.

- [ ] **Step 1: Inject the catalog registry**

Add the field alongside the existing dependencies:

```java
    private final org.i19n.eventorch.modules.event.planning.application.extraction.catalog
        .EventPlanningCatalogRegistry catalogRegistry;
```

- [ ] **Step 2: Add the catalog-options builder**

```java
    /**
     * The closed vocabulary this event may select from.
     *
     * Deliberately uses {@code workstreams(...)} rather than
     * {@code resolvedWorkstreams(...)}: the condition gates are retired from
     * selection (ADR-019). They matched keywords in the model's own
     * clarification questions rather than the brief's facts, and could only
     * ever add services, never withhold one — which is why an unconditional
     * venue entry gave a fully virtual event a venue line.
     */
    private List<CorporateEventAIPort.CatalogServiceOption> catalogOptions(String subtypeName) {
        return EventPlanningCatalog.toEntries(
                catalogRegistry.forEventType(EventType.CORPORATE_EVENT).workstreams(subtypeName))
            .stream()
            .map(entry -> new CorporateEventAIPort.CatalogServiceOption(
                entry.slug(),
                entry.displayName(),
                entry.workstreamSlug(),
                entry.category() != null ? entry.category().name() : null,
                entry.riskIfMissing()))
            .toList();
    }

    /** Slug allow-list for the post-response backstop. */
    private java.util.Set<String> catalogSlugs(String subtypeName) {
        return catalogOptions(subtypeName).stream()
            .map(CorporateEventAIPort.CatalogServiceOption::slug)
            .collect(java.util.stream.Collectors.toSet());
    }
```

Add imports:
```java
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
```

- [ ] **Step 3: Pass the options into the prompt**

`buildPrompt` needs the subtype. It already receives `plan`, so derive it inside and replace the `List.of()` placeholder from Task 2:

```java
        String subtypeName = plan.getPrimarySubtype() != null
            ? plan.getPrimarySubtype().name() : null;
        return new CorporateEventAIPort.BudgetEstimatePrompt(
            eventName, eventType, currency, givenTotal,
            venueName, venueCity, venueCountry, attendance,
            duration, multiDay,
            inclusions, exclusions, deliverables,
            programmeFormat, sessions,
            norm, catalogOptions(subtypeName)
        );
```

- [ ] **Step 4: Update the test constructor**

`BudgetEstimateServiceTest.newService()` constructs the service positionally and will not compile. Add a real registry — the catalog is deterministic, so exercise it rather than mocking:

```java
    private final org.i19n.eventorch.modules.event.planning.application.extraction.catalog
        .EventPlanningCatalogRegistry catalogRegistry =
        new org.i19n.eventorch.modules.event.planning.application.extraction.catalog
            .EventPlanningCatalogRegistry(java.util.List.of(
                new org.i19n.eventorch.modules.event.planning.application.extraction.catalog
                    .corporate.CorporateEventCatalog()));
```

Then append `catalogRegistry` to the `new BudgetEstimateService(...)` argument list in field order.

Run: `grep -n "class EventPlanningCatalogRegistry" -A 12 server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/catalog/EventPlanningCatalogRegistry.java` first, and match its actual constructor shape — if it takes a `List<EventPlanningCatalog>`, the above is correct; if it is annotation-driven with a different signature, adapt.

- [ ] **Step 5: Verify**

Run: `cd server && ./gradlew check`
Expected: BUILD SUCCESSFUL.

- [ ] **Step 6: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateService.java \
        server/src/test/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateServiceTest.java
git commit -m "feat(budget): offer the estimate the catalog it must select from

Uses the unfiltered catalog rather than the condition-resolved one: the gates
are retired from selection per ADR-019, because they keyword-matched the
model's own clarification questions instead of the brief's facts and could
only add services, never withhold one."
```

---

### Task 4: New system prompt and dynamic schema

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/BudgetEstimateAi.java`

**Interfaces:**
- Consumes: `BudgetEstimateDraft.EstimateLine` / `UncataloguedItem` from Task 1.
- Produces: `static String estimateJsonSchema(List<String> catalogSlugs)` replacing the `ESTIMATE_JSON_SCHEMA` constant; `SYSTEM_PROMPT` rewritten; `parse(...)` reads the new fields.

- [ ] **Step 1: Replace SYSTEM_PROMPT**

```java
    static final String SYSTEM_PROMPT = """
        You are a senior corporate-event budget estimator. You are given an
        event's confirmed Understanding of the Brief and a catalog of external
        services that may be purchased for this event type.

        Your job is SELECTION and ESTIMATION, not invention.

        SELECTION — decide which catalog services this event actually needs:
        - `scope` (inclusions, exclusions, deliverables) is the foundation.
          Every other section of the understanding corroborates or refines it.
        - Read every section. A populated `accommodation`, `transportAndLogistics`,
          `catering`, `avProductionAndTechnology`, `registration`, or
          `complianceAndGovernance` section is direct evidence that the matching
          service is needed.
        - Select ONLY what this event needs. A virtual event needs no venue. A
          single-day event needs no accommodation. Omitting a service the event
          does not need is correct behaviour, not an error.
        - NEVER select a service that `scope.exclusions` rules out.
        - You may ONLY return slugs present in the supplied catalogServices list.

        For each selected service return:
        - catalogServiceSlug: exactly as supplied
        - estimatedAmount: plain number, the event's own currency
        - justifyingSection: the understanding section that put it on the plan
          (e.g. "scope.inclusions", "accommodation", "audience")
        - rationale: one sentence tying the figure to the brief's own factors
        - confidence: LOW | MEDIUM | HIGH

        ESTIMATION — ground every figure in the supplied facts:
        - LOCATION: apply realistic regional cost levels for the venue city and country.
        - ATTENDANCE: scale head-count-driven costs by expected attendance.
        - DURATION / PROGRAMME: multi-day and complex programmes cost more.

        UNCATALOGUED SCOPE — if the brief requires spend that NO catalog service
        represents, put it in `uncatalogued` with a label, amount, rationale, and
        justifying section. Do NOT force it onto a near-miss slug: a wrong
        attribution is harder to correct than an honest gap. Leave the array
        empty when the catalog covers everything.

        Do NOT estimate a contingency reserve. It is computed separately.

        Return ONLY JSON. No prose, no code fences.
        """;
```

- [ ] **Step 2: Replace the static schema with a builder**

Delete the `ESTIMATE_JSON_SCHEMA` constant and add:

```java
    /**
     * Strict response schema, built per request because the allowed service
     * slugs depend on the event's subtype.
     *
     * The enum is the contract: a slug the provider validates before returning
     * cannot drift, whereas prose asking it to "only use these" is a request.
     * Same reasoning as the capabilityType enum this replaces — see the commit
     * that introduced schema-enforced estimates.
     */
    static String estimateJsonSchema(List<String> catalogSlugs) {
        String slugEnum = catalogSlugs.stream()
            .map(slug -> "\"" + slug + "\"")
            .collect(java.util.stream.Collectors.joining(", "));
        return """
            {
              "type": "object",
              "additionalProperties": false,
              "required": ["lines", "uncatalogued", "assumptions", "factorsConsidered", "overallConfidence", "currency"],
              "properties": {
                "lines": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "additionalProperties": false,
                    "required": ["catalogServiceSlug", "estimatedAmount", "justifyingSection", "rationale", "confidence"],
                    "properties": {
                      "catalogServiceSlug": { "type": "string", "enum": [%s] },
                      "estimatedAmount": { "type": "number" },
                      "justifyingSection": { "type": "string" },
                      "rationale": { "type": ["string", "null"] },
                      "confidence": { "type": ["string", "null"] }
                    }
                  }
                },
                "uncatalogued": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "additionalProperties": false,
                    "required": ["label", "estimatedAmount", "rationale", "justifyingSection"],
                    "properties": {
                      "label": { "type": "string" },
                      "estimatedAmount": { "type": "number" },
                      "rationale": { "type": ["string", "null"] },
                      "justifyingSection": { "type": ["string", "null"] }
                    }
                  }
                },
                "assumptions": { "type": "array", "items": { "type": "string" } },
                "factorsConsidered": { "type": "array", "items": { "type": "string" } },
                "overallConfidence": { "type": ["string", "null"] },
                "currency": { "type": ["string", "null"] }
              }
            }
            """.formatted(slugEnum);
    }
```

Note: the schema no longer asks for `label` or `capabilityType` on a line — both are derived from the catalog in Task 7, which is what makes the vocabulary single.

- [ ] **Step 3: Update parse(...)**

```java
    static BudgetEstimateDraft parse(String content, ObjectMapper objectMapper) throws IOException {
        JsonNode root = objectMapper.readTree(content);
        List<BudgetEstimateDraft.EstimateLine> lines = new ArrayList<>();
        JsonNode lineNodes = root.get("lines");
        if (lineNodes != null && lineNodes.isArray()) {
            for (JsonNode node : lineNodes) {
                lines.add(new BudgetEstimateDraft.EstimateLine(
                    text(node, "label"),
                    text(node, "scopeReference"),
                    null,                       // capability derived from the catalog
                    amount(node, "estimatedAmount"),
                    text(node, "rationale"),
                    text(node, "confidence"),
                    text(node, "catalogServiceSlug"),
                    text(node, "justifyingSection")));
            }
        }
        List<BudgetEstimateDraft.UncataloguedItem> uncatalogued = new ArrayList<>();
        JsonNode uncatalogedNodes = root.get("uncatalogued");
        if (uncatalogedNodes != null && uncatalogedNodes.isArray()) {
            for (JsonNode node : uncatalogedNodes) {
                uncatalogued.add(new BudgetEstimateDraft.UncataloguedItem(
                    text(node, "label"),
                    amount(node, "estimatedAmount"),
                    text(node, "rationale"),
                    text(node, "justifyingSection")));
            }
        }
        return new BudgetEstimateDraft(
            lines,
            stringList(root.get("assumptions")),
            stringList(root.get("factorsConsidered")),
            text(root, "overallConfidence"),
            text(root, "currency"),
            uncatalogued);
    }
```

Reuse the file's existing null-safe helpers. Run `grep -n "private static\|static String text\|static BigDecimal\|stringList" server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/BudgetEstimateAi.java` and adapt the names above to whatever already exists rather than adding duplicates.

- [ ] **Step 4: Verify**

Run: `cd server && ./gradlew check`
Expected: BUILD SUCCESSFUL. `OpenAICorporateEventGateway` will fail to compile on the deleted constant — that is Task 5.

- [ ] **Step 5: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/BudgetEstimateAi.java
git commit -m "feat(budget): make the estimate select catalog services from the UOB

The prompt now asks for selection from a supplied vocabulary rather than
free-text invention, with scope as the foundation and every other
understanding section as corroboration, and requires the section justifying
each choice so a planner can be shown why a service is on the plan. The
schema is built per request because the allowed slugs depend on subtype --
an enum the provider validates cannot drift the way prose can. Unmappable
scope has its own array so the model is never forced onto a wrong slug."
```

---

### Task 5: Wire the OpenAI gateway to the per-request schema

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/OpenAICorporateEventGateway.java:174-192`

**Interfaces:**
- Consumes: `BudgetEstimateAi.estimateJsonSchema(List<String>)` from Task 4; `BudgetEstimatePrompt.catalogServices()` from Task 2.

- [ ] **Step 1: Build the schema from the prompt's own catalog**

```java
        try {
            String inputJson = objectMapper.writeValueAsString(prompt);
            List<String> slugs = prompt.catalogServices() == null ? List.of()
                : prompt.catalogServices().stream()
                    .map(CorporateEventAIPort.CatalogServiceOption::slug)
                    .toList();
            // An empty catalog would produce an empty enum, which is not valid
            // JSON Schema and would have the provider reject every response.
            ResponseFormat format = slugs.isEmpty()
                ? ResponseFormat.jsonObject()
                : ResponseFormat.schema("budget_estimate",
                    BudgetEstimateAi.estimateJsonSchema(slugs), objectMapper);
            String content = sendRequest(inputJson, BudgetEstimateAi.SYSTEM_PROMPT, 0.3, 4096, format);
            if (content == null || content.isBlank()) return null;
            return BudgetEstimateAi.parse(content, objectMapper);
        } catch (Exception e) {
            log.warn("OpenAI budget estimate failed: {}", e.getMessage());
            return null;
        }
```

- [ ] **Step 2: Verify**

Run: `cd server && ./gradlew check`
Expected: BUILD SUCCESSFUL.

- [ ] **Step 3: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/OpenAICorporateEventGateway.java
git commit -m "feat(budget): constrain OpenAI to the event's own service vocabulary

The slug enum is built from the catalog offered on the prompt, so the
provider rejects an out-of-vocabulary slug before returning rather than
leaving Java to detect it afterwards. Falls back to plain JSON mode when the
catalog is empty, since an empty enum is not valid JSON Schema."
```

---

### Task 6: Teach the offline provider to speak catalog

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/NoopCorporateEventGateway.java:91-115`

**Interfaces:**
- Consumes: `BudgetEstimatePrompt.catalogServices()`, `CatalogServiceOption`, `EstimateLine`.

**Why this task is not optional:** `application.yaml` defaults the AI provider to the offline deterministic one. Left alone it emits free-text lines with no slug, so after Task 7 every line from the default provider would land as uncatalogued — the default configuration would produce a fully unresolvable estimate.

- [ ] **Step 1: Select catalog services instead of inventing labels**

Replace the body of `estimateBudget` that builds lines from scope strings:

```java
    @Override
    public BudgetEstimateDraft estimateBudget(BudgetEstimatePrompt prompt) {
        if (prompt == null) {
            return BudgetEstimateDraft.empty();
        }
        int attendance = prompt.expectedAttendance() != null ? prompt.expectedAttendance() : 100;
        double attendanceFactor = Math.min(20.0, Math.max(1.0, attendance / 100.0));
        double locationMultiplier = locationMultiplier(prompt.venueCity(), prompt.venueCountry());
        double durationMultiplier = prompt.multiDay() ? 1.6 : 1.0;
        String currency = prompt.currency() != null ? prompt.currency() : "GBP";

        // Deterministic stand-in for selection: price every service the catalog
        // offers for this event type. Cruder than a model reading the brief, but
        // it speaks the same vocabulary, so the offline path produces a plan
        // that is structurally identical to a live one.
        List<BudgetEstimateDraft.EstimateLine> lines = new ArrayList<>();
        List<CorporateEventAIPort.CatalogServiceOption> options =
            prompt.catalogServices() != null ? prompt.catalogServices() : List.of();
        for (CorporateEventAIPort.CatalogServiceOption option : options) {
            BigDecimal amount = BigDecimal.valueOf(
                    5000.0 * attendanceFactor * locationMultiplier * durationMultiplier)
                .setScale(2, java.math.RoundingMode.HALF_UP);
            lines.add(new BudgetEstimateDraft.EstimateLine(
                option.displayName(),
                null,
                null,
                amount,
                "Deterministic offline estimate scaled by attendance, location, and duration.",
                "LOW",
                option.slug(),
                "scope.inclusions"));
        }
        if (lines.isEmpty()) {
            return BudgetEstimateDraft.empty();
        }
        return new BudgetEstimateDraft(
            lines,
            List.of("Offline deterministic estimate — figures are indicative only."),
            List.of("Attendance", "Location", "Duration"),
            "LOW",
            currency,
            List.of());
    }
```

Remove the now-unused `appendLines(...)` and `estimateLine(...)` helpers if nothing else calls them. Verify first:

Run: `grep -n "appendLines\|estimateLine(" server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/NoopCorporateEventGateway.java`

Keep `locationMultiplier(...)`, which is still used.

- [ ] **Step 2: Verify**

Run: `cd server && ./gradlew check`
Expected: BUILD SUCCESSFUL.

- [ ] **Step 3: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/NoopCorporateEventGateway.java
git commit -m "feat(budget): make the offline estimator speak catalog

The offline provider is the configured default, and it emitted free-text
labels with no catalog identity -- so once slugs became load-bearing every
line it produced would have been unresolvable. It now prices catalog
services directly. The selection is cruder than a model reading the brief,
but it uses the same vocabulary, so the offline path produces a structurally
valid plan rather than a differently-shaped one."
```

---

### Task 7: Java backstop — enforce the vocabulary

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateService.java`

**Interfaces:**
- Consumes: `catalogSlugs(String)` and `catalogOptions(String)` from Task 3.
- Produces: `private BudgetEstimateDraft canonicalise(BudgetEstimateDraft draft, String subtypeName)`, applied in `generateEstimate` immediately after `withEveryLineClassified`.

**Why:** only OpenAI enforces the schema. Anthropic and DeepSeek are prompt-only, so an invalid or missing slug must be caught in Java — the same asymmetry the `capabilityType` classifier backstop already handles.

- [ ] **Step 1: Add the canonicaliser**

```java
    /**
     * Enforces the single vocabulary after the model has answered.
     *
     * A line naming a real catalog service takes that service's display name and
     * capability from the catalog rather than from the model, so the Budget page
     * and the Master Plan cannot describe the same work in different words. A
     * line naming nothing recognisable is moved to `uncatalogued` rather than
     * dropped: money must never disappear because a slug was wrong, and an
     * explicit gap is what Slice 2's resolution flow acts on.
     *
     * Only OpenAI validates the slug enum before responding; Anthropic and
     * DeepSeek are prompt-only, so this is the backstop that makes the
     * guarantee provider-independent.
     */
    private BudgetEstimateDraft canonicalise(BudgetEstimateDraft draft, String subtypeName) {
        Map<String, CorporateEventAIPort.CatalogServiceOption> optionsBySlug =
            catalogOptions(subtypeName).stream()
                .collect(java.util.stream.Collectors.toMap(
                    CorporateEventAIPort.CatalogServiceOption::slug,
                    java.util.function.Function.identity(),
                    (first, ignored) -> first));

        List<BudgetEstimateDraft.EstimateLine> kept = new ArrayList<>();
        List<BudgetEstimateDraft.UncataloguedItem> uncatalogued =
            new ArrayList<>(draft.uncatalogued());

        for (BudgetEstimateDraft.EstimateLine line : draft.lines()) {
            CorporateEventAIPort.CatalogServiceOption option =
                line.catalogServiceSlug() == null ? null
                    : optionsBySlug.get(line.catalogServiceSlug());
            if (option == null) {
                log.info("Estimate line \"{}\" names no catalog service ({}); "
                    + "moving it to uncatalogued scope for planner resolution.",
                    line.label(), line.catalogServiceSlug());
                uncatalogued.add(new BudgetEstimateDraft.UncataloguedItem(
                    line.label(), line.estimatedAmount(),
                    line.rationale(), line.justifyingSection()));
                continue;
            }
            kept.add(new BudgetEstimateDraft.EstimateLine(
                option.displayName(),          // catalog owns the name, not the model
                line.scopeReference(),
                line.capabilityType(),
                line.estimatedAmount(),
                line.rationale(),
                line.confidence(),
                option.slug(),
                line.justifyingSection()));
        }
        return new BudgetEstimateDraft(
            kept, draft.assumptions(), draft.factorsConsidered(),
            draft.overallConfidence(), draft.currency(), List.copyOf(uncatalogued));
    }
```

Add `import java.util.Map;` and `import java.util.ArrayList;` if absent.

- [ ] **Step 2: Apply it in generateEstimate**

The contingency line has a null slug by design and must not be swept into uncatalogued, so canonicalise **before** the floor is enforced:

```java
        draft = withEveryLineClassified(draft);
        draft = canonicalise(draft, subtypeName);
```

`subtypeName` is already derived in Task 3's `buildPrompt` change; derive it in `generateEstimate` too:

```java
        String subtypeName = plan.getPrimarySubtype() != null
            ? plan.getPrimarySubtype().name() : null;
```

Confirm ordering by reading the method — `contingencyCalculator.enforceFloor(...)` must come after this line.

- [ ] **Step 3: Verify ordering and suite**

Run: `grep -n "withEveryLineClassified\|canonicalise\|enforceFloor" server/src/main/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateService.java`
Expected: in `generateEstimate`, order is `withEveryLineClassified` → `canonicalise` → `enforceFloor`.

Run: `cd server && ./gradlew check`
Expected: BUILD SUCCESSFUL. `BudgetEstimateServiceTest.generatePersistsGeneratedEstimateWithAnalysisAndNeverMutatesGivenBudget` builds an AI draft with label `"Venue"` and no slug — under the backstop it now lands in uncatalogued, so `estimatedTotal` drops to the contingency figure alone. Update that test's fixture to use a real slug (`"venue"`) and its assertions accordingly; do not weaken the assertions to make them pass.

- [ ] **Step 4: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateService.java \
        server/src/test/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateServiceTest.java
git commit -m "fix(budget): enforce the catalog vocabulary after the model answers

Only OpenAI validates the slug enum before responding; Anthropic and DeepSeek
are prompt-only, so the guarantee has to hold in Java to be
provider-independent. A recognised slug takes its name from the catalog
rather than the model, which is what stops the Budget page and the Master
Plan describing one piece of work in two vocabularies. An unrecognised one
moves to uncatalogued rather than being dropped -- money must not disappear
because a slug was wrong."
```

---

### Task 8: Record the work

**Files:**
- Modify: `.ai/state/awaiting-tests.md`, `.ai/state/current-feature.md`, `.ai/state/last-output.md`

- [ ] **Step 1: Log the tests this slice would need**

Append to the `## Pending` section of `.ai/state/awaiting-tests.md`, following the existing entry format:

- **Catalog vocabulary enforcement** — `BudgetEstimateService.canonicalise`: a line with a valid slug takes the catalog display name and keeps its amount; a line with an unknown slug moves to `uncatalogued` with its amount preserved; a line with a null slug likewise; the contingency line survives `enforceFloor` afterwards with its null slug intact. *Why:* this is the only provider-independent guarantee of the single vocabulary, and a regression silently reintroduces two-vocabulary drift.
- **Dynamic schema shape** — `BudgetEstimateAi.estimateJsonSchema`: produces valid JSON containing every supplied slug in the enum, and the OpenAI gateway falls back to plain JSON mode on an empty catalog. *Why:* a malformed schema makes the provider reject every response, failing estimation entirely.
- **Offline provider speaks catalog** — `NoopCorporateEventGateway.estimateBudget`: every emitted line carries a slug present in `prompt.catalogServices()`; an empty catalog yields an empty draft rather than free-text lines. *Why:* this is the configured default provider; if it drifts, the default configuration produces fully unresolvable estimates.
- **Selection reads the whole UOB** — `BudgetEstimateService.buildPrompt`: the prompt carries the complete normalization and the unfiltered catalog for the subtype. *Why:* the retired condition system's defect was reading three UOB fields; a regression to a flattened projection would reintroduce it invisibly.

- [ ] **Step 2: Update state files**

Add a dated section to `.ai/state/current-feature.md` and `.ai/state/last-output.md` describing: what slice 1 changed, that selection is now UOB-driven with no floor, that conditions are retired from selection but still live in `CorporatePlanGenerationService` until slice 5, and the verification run.

- [ ] **Step 3: Commit**

```bash
git add .ai/state/
git commit -m "docs(state): record catalog-driven estimate slice 1"
```

---

## Self-Review

**Spec coverage (§1–§2 of the design doc):**
- No mandatory baseline → Task 3 uses `workstreams(...)` not `resolvedWorkstreams(...)`; Task 4's prompt states omission is correct behaviour. ✓
- Whole UOB, scope as foundation → Task 2 carries `understanding`; Task 4's prompt names scope as foundation and lists the corroborating sections. ✓
- Rationale citing a UOB section → `justifyingSection`, required in the schema. ✓
- Selects from catalog, cannot invent → schema enum (OpenAI) + Task 7 backstop (all providers). ✓
- Catalog owns the name → Task 7 overwrites label from the catalog. ✓
- Uncatalogued scope carried, not force-fitted → Task 1 model, Task 4 schema array, Task 7 routing. ✓
- Contingency unchanged → Task 1 keeps the null slug; Task 7 runs before `enforceFloor`. ✓

**Deferred to later slices, by design:** coverage check (slice 3), acceptance gate and resolution UI (slice 2), atomic import and workstream-grouping rewrite (slice 5), `ServiceCondition` quarantine (slice 5). Not gaps.

**Type consistency:** `catalogServiceSlug`/`justifyingSection` used identically in Tasks 1, 4, 6, 7. `CatalogServiceOption` accessors (`slug()`, `displayName()`) consistent in Tasks 2, 3, 5, 6, 7. `estimateJsonSchema(List<String>)` defined in Task 4, called in Task 5. `canonicalise(draft, subtypeName)` defined and called in Task 7.

**Known risk flagged for the executor:** Task 3 Step 4 and Task 7 Step 3 both require adapting existing tests. Neither may be made to pass by weakening an assertion — if a test cannot be updated honestly, stop and report.
