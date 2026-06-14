# Corporate Event Catalog, Workstream–Service Unification, and Progress Tracking

**Date:** 2026-05-26
**Status:** Approved for implementation planning
**Owner:** Backend (Java / Spring Boot)
**Scope:** `server/src/main/java/org/i19n/eventorch/modules/event/...`

## 1. Goal

Make the planning pipeline produce **consistent, predictable, event-shape-appropriate** workstreams and services for every corporate event, regardless of how dense the source brief is or which LLM call fails.

The current pipeline tops out at ~12 services for *every* corporate event, because:

- The deterministic fallback in `CorporatePlanGenerationService.defaultServices` hardcodes exactly 12 services and ignores the subtype.
- The plan-generation prompt in `DeepSeekCorporateEventGateway` lists 20 service categories but never tells the model how many services to produce, so LLMs converge on a canonical ~10-12 list.
- No catalog / source of truth exists outside the LLM, so brief-density and prompt drift directly shape the output.

This design replaces that with a deterministic per-subtype service catalog, a clean workstream–service link, and a derived progress model — while preserving the pluggability needed to add non-corporate event packages later.

## 2. Non-goals

- Implementing non-corporate event packages (e.g. social). The design must support it; we do not build it.
- Changing the AI provider or the existing extraction / classification / normalization pipeline.
- Persisting progress values. Progress is derived on read.
- Deliverable-based or hybrid progress models. Status-based v1 only.
- Coordination / Execution phase work. This spec is Planning Phase.

The brief-normalization truncation bug (`max_tokens` cap on `normalize`, plus a fallback that discarded extraction data) is **already fixed** outside this spec.

## 3. Pluggability principle

Today the pipeline is hardcoded to corporate events. After this change, the architecture supports multiple **event packages**:

```
User → upload brief → identify EventType (CORPORATE_EVENT today; SOCIAL_EVENT/etc. later)
   → EventPlanningCatalogRegistry.forEventType(type)
   → that package's catalog + AI port + plan-generation flow
   → universal Plan output (workstreams, services, dependencies, risks, progress)
```

The seams (interface, registry, generic entry record) are built now. Only the corporate implementation is wired. Adding a second event package later means: implement `EventPlanningCatalog`, register the bean — no surgery in shared code.

## 4. Architecture

### 4.1 New files

```
modules/event/application/extraction/catalog/
├── EventPlanningCatalog.java          NEW  interface — one impl per event package
├── EventCatalogEntry.java             NEW  immutable record (event-type-agnostic)
├── WorkstreamTemplate.java            NEW  record
├── RiskTemplate.java                  NEW  record
├── ProgressCalculator.java            NEW  pure functions, no event-type knowledge
├── EventPlanningCatalogRegistry.java  NEW  routes EventType → catalog
└── corporate/
    └── CorporateEventCatalog.java     NEW  the only impl for now
```

### 4.2 Modified files

```
CorporatePlanGenerationService.java    catalog-driven; drops hardcoded defaultServices/defaultWorkstreams
PlanningServiceNormalizer.java         gains mergeWithCatalog: ensures baseline present, drops ungrounded AI extras
PlanningDashboardSnapshotService.java  exposes derived progress; queries services by workstreamId
DeepSeekCorporateEventGateway.java     plan-generation prompt receives required-services baseline as JSON
Workstream entity                      drops serviceIdsJson column (Flyway migration)
ServiceRequirement repository          adds findByPlanIdAndWorkstreamId
PlanningDashboardSnapshotResponse DTO  adds progressPercent on WorkstreamNode + ServiceNode; planProgressPercent on PlanOverview
```

### 4.3 Interface

```java
public interface EventPlanningCatalog {
    EventType eventType();
    List<EventCatalogEntry> requiredServices(String subtypeName);
    List<WorkstreamTemplate> requiredWorkstreams(String subtypeName);
    List<RiskTemplate> defaultRisks(String subtypeName);
    List<EventCatalogEntry> applyConditionals(
        List<EventCatalogEntry> base, CorporateEventNormalization normalization);
}
```

`subtypeName` is a String so cross-package code does not depend on a package-specific subtype enum. Each impl re-resolves to its own enum internally.

### 4.4 Catalog entry shape

```java
public record EventCatalogEntry(
    String slug,                       // "venue", "product-demo-station"
    String workstreamSlug,             // "venue-and-space"
    String displayName,
    ServiceCategory category,
    Priority defaultPriority,
    ServiceTiming defaultTiming,
    ServiceRequirementStatus defaultStatus,   // REQUIRED, OPTIONAL, or IDENTIFIED
    PhaseScope requiredPhase,
    String defaultOwnerRole,
    String riskIfMissing,
    List<String> dependsOnSlugs        // baseline edges
) {}
```

### 4.5 Registry

```java
@Component
public class EventPlanningCatalogRegistry {
    private final Map<EventType, EventPlanningCatalog> byType;

    public EventPlanningCatalogRegistry(List<EventPlanningCatalog> catalogs) {
        this.byType = catalogs.stream()
            .collect(toMap(EventPlanningCatalog::eventType, identity()));
    }

    public EventPlanningCatalog forEventType(EventType type) {
        EventPlanningCatalog catalog = byType.get(type);
        if (catalog == null) {
            throw new IllegalStateException("No catalog registered for event type: " + type);
        }
        return catalog;
    }
}
```

## 5. Workstream ↔ Service relationship

Today there are two representations:

- `Workstream.serviceIdsJson` — a JSON blob of service IDs.
- `ServiceRequirement.workstreamId` — a string ID on the service.

Both written on plan generation, both readable, both can drift.

**After:** `ServiceRequirement.workstreamId` is the only representation. `Workstream.serviceIdsJson` is removed.

Workstream-to-service lookup uses a new repository method:

```java
List<ServiceRequirement> findByPlanIdAndWorkstreamId(UUID planId, String workstreamId);
```

### 5.1 `serviceIdsJson` removal — safety audit

The column is read in exactly four places. All have a replacement.

| Location | Today | After |
|---|---|---|
| `Workstream` entity | `serviceIdsJson` column + getter/setter | Removed (Flyway migration) |
| `CorporatePlanGenerationService.persistWorkstreams` | `w.setServiceIdsJson(serialize(def.serviceIds()))` | Line removed |
| `PlanningDashboardSnapshotService.toWorkstreamNode` | `deserializeStringList(workstream.getServiceIdsJson())` | Query: `serviceRequirementRepository.findByPlanIdAndWorkstreamId(planId, ws.id()).stream().map(ServiceRequirement::getServiceCode).toList()` |
| `PlanningServiceNormalizer.normalizeWorkstreams` | Computes `serviceIds` list into in-memory `WorkstreamDef` | Still produces the list in-memory for the plan response; never persisted |

`PlanningDashboardSnapshotResponse.WorkstreamNode.serviceIds` (consumed by the UI) is preserved — populated from the query instead of the JSON column. No API contract change.

### 5.2 Flyway migration

`server/src/main/resources/db/migration/V{next}__drop_workstream_service_ids_json.sql`:

```sql
ALTER TABLE workstream DROP COLUMN service_ids_json;
```

The reverse direction is unsupported (we treat this column as removed for good). Existing rows: nothing to migrate — `ServiceRequirement.workstreamId` is already populated wherever this column had data.

## 6. Catalog content (corporate)

### 6.1 Three-tier service model

```
final services for a plan = SHARED baseline
                          + CONDITIONAL adders (triggered by normalization signals)
                          + SUBTYPE extras (per-subtype catalog)
                          + AI-emitted extras (kept only if grounded in brief)
```

### 6.2 SHARED baseline (8 services, every corporate event)

| slug | category | workstream | priority | timing |
|---|---|---|---|---|
| `venue` | VENUE_AND_SPACE | venue-and-space | CRITICAL | HYBRID |
| `catering` | CATERING_AND_HOSPITALITY | catering-and-hospitality | HIGH | EVENT_DAY |
| `registration` | REGISTRATION_AND_DELEGATE_MANAGEMENT | registration-and-delegates | HIGH | PRE_EVENT |
| `av-production` | AV_AND_PRODUCTION | av-production-and-tech | HIGH | HYBRID |
| `branding-signage` | BRANDING_AND_SIGNAGE | branding-print-signage | MEDIUM | PRE_EVENT |
| `event-tech` | EVENT_TECHNOLOGY | av-production-and-tech | MEDIUM | PRE_EVENT |
| `communications` | COMMUNICATIONS_AND_MARKETING | communications-and-marketing | MEDIUM | HYBRID |
| `insurance-compliance` | LEGAL_COMPLIANCE_AND_INSURANCE | risk-compliance-sustainability | HIGH | PRE_EVENT |

### 6.3 CONDITIONAL adders

Each conditional fires on a deterministic signal computed from the normalized brief.

| slug | trigger | category |
|---|---|---|
| `accommodation` | `normalization.eventIdentity.dates` spans more than one day OR `audience.audienceProfile`/raw brief mentions "overnight"/"out of town" | ACCOMMODATION |
| `transport-logistics` | `venueAndSpaces.city` differs from host org HQ city (when known) OR brief mentions "shuttle"/"transfer"/"coach" | TRANSPORT_AND_LOGISTICS |
| `security` | `audience.expectedAttendance` > 100 OR brief mentions "VIP"/"public"/"press" | SECURITY_AND_ACCESS_CONTROL |
| `photography-videography` | brief mentions "photography"/"videography"/"content capture"/"press"/"recap" | MEDIA_PHOTO_VIDEO |
| `speaker-management` | brief mentions external speakers / keynotes / panellists by name or role | SPEAKER_MANAGEMENT |
| `sustainability-reporting` | brief mentions "ESG"/"carbon"/"sustainability policy"/"WorldClimate" | SUSTAINABILITY_AND_ESG |

Trigger evaluation lives in `CorporateEventCatalog.applyConditionals(base, normalization)`. The method is a pure function. The raw-brief text used for keyword checks comes from `normalization` (extracted fields, plannerQuestions, contradictions notes) — not the original blob — so the check is stable.

### 6.4 Per-subtype extras (all 19)

| Subtype | Count | Slugs |
|---|---|---|
| `CORPORATE_CONFERENCE` | 4 | `session-programme-design`, `breakout-rooms`, `delegate-packs`, `post-event-survey` |
| `LEADERSHIP_SUMMIT` | 4 | `strategy-content-curation`, `executive-briefings`, `confidentiality-controls`, `summit-output-publication` |
| `PRODUCT_LAUNCH` | 6 | `product-demo-station`, `reveal-film`, `media-press-pack`, `investor-briefings`, `lead-capture-pipeline`, `early-adopter-programme` |
| `AWARDS_GALA` | 5 | `awards-protocol`, `trophy-fabrication`, `mc-host`, `entertainment-production`, `gala-protocol` |
| `ANNUAL_GENERAL_MEETING` | 5 | `shareholder-registration`, `voting-mechanism`, `governance-documentation`, `minute-taking`, `regulatory-filings` |
| `BOARD_MEETING` | 4 | `board-pack-distribution`, `minute-taking`, `confidentiality-controls`, `governance-documentation` |
| `EXECUTIVE_RETREAT` | 4 | `retreat-programme`, `wellness-activities`, `private-dining`, `offsite-venue-vetting` |
| `TRAINING_WORKSHOP` | 5 | `learning-design`, `facilitator-management`, `training-materials`, `assessment-certification`, `breakout-rooms` |
| `SEMINAR` | 3 | `speaker-content-prep`, `cpd-tracking`, `audience-q-and-a` |
| `NETWORKING_EVENT` | 3 | `networking-facilitation`, `name-badges`, `conversation-prompts` |
| `INVESTOR_EVENT` | 5 | `ir-collateral`, `financial-disclosure`, `analyst-briefings`, `one-on-one-scheduling`, `regulatory-disclosure` |
| `PRESS_BRIEFING` | 5 | `media-list-mgmt`, `press-kit`, `spokesperson-prep`, `embargo-mgmt`, `post-briefing-distribution` |
| `COMPANY_TOWN_HALL` | 4 | `ceo-stage-mgmt`, `audience-q-and-a`, `internal-streaming`, `recording-distribution` |
| `TEAM_OFFSITE` | 4 | `offsite-venue-vetting`, `team-building-activities`, `group-facilitation`, `evening-programme` |
| `CORPORATE_DINNER` | 3 | `table-plan-mgmt`, `vip-host-allocation`, `evening-entertainment` |
| `RECRUITMENT_EVENT` | 5 | `candidate-mgmt`, `employer-branding`, `assessment-stations`, `recruiter-mgmt`, `post-event-pipeline` |
| `TRADE_SHOW_EXPO` | 6 | `exhibitor-management`, `floor-plan-design`, `sponsor-activations`, `stand-build`, `lead-scanners`, `visitor-mgmt` |
| `CLIENT_APPRECIATION_EVENT` | 4 | `client-vip-handling`, `gift-curation`, `evening-programme`, `client-feedback` |
| `INTERNAL_STRATEGY_SESSION` | 4 | `strategy-facilitation`, `breakout-mgmt`, `confidentiality-controls`, `action-tracking` |

Full per-entry fields (`category`, `defaultPriority`, `defaultTiming`, `defaultOwnerRole`, `riskIfMissing`, `dependsOnSlugs`, `workstreamSlug`) are defined in `CorporateEventCatalog`. The implementation plan enumerates them.

### 6.5 Workstreams

**Shared (11):**
`venue-and-space`, `programme-and-content`, `registration-and-delegates`, `catering-and-hospitality`, `av-production-and-tech`, `branding-print-signage`, `communications-and-marketing`, `travel-accommodation-transport`, `risk-compliance-sustainability`, `stakeholder-governance`, `budget-financial-control`.

**Per-subtype additions** (only when subtype extras need them):

| Subtype | Added workstreams |
|---|---|
| `PRODUCT_LAUNCH` | `product-demo-messaging`, `media-pr` |
| `AWARDS_GALA` | `awards-protocol`, `entertainment-stage` |
| `LEADERSHIP_SUMMIT` | `strategy-content`, `executive-alignment` |
| `ANNUAL_GENERAL_MEETING` | `governance-voting`, `shareholder-comms` |
| `TRAINING_WORKSHOP` | `learning-design`, `facilitator-mgmt` |
| `TRADE_SHOW_EXPO` | `exhibitor-management`, `booth-floor-plan` |
| `INVESTOR_EVENT` | `investor-relations`, `regulatory-disclosure` |
| `PRESS_BRIEFING` | `media-relations`, `spokesperson-prep` |
| `RECRUITMENT_EVENT` | `candidate-pipeline`, `employer-branding` |
| All others | none beyond shared |

A workstream is only persisted for a plan if at least one of its services is in scope (i.e. not all `NOT_APPLICABLE`).

### 6.6 Default dependencies (baseline + per-subtype)

**Universal (8 baseline edges):**

- `registration` → `catering` (dietary data flows in)
- `registration` → `accommodation` (room blocks need head counts)
- `venue` → `av-production` (rig requires venue access)
- `venue` → `branding-signage` (signage installs in venue)
- `speaker-management` → `av-production` (speaker AV needs sync)
- `event-tech` → `registration` (registration platform is event tech)
- `insurance-compliance` → `venue` (insurance contract aligns with venue)
- `communications` → `registration` (invitations drive registration)

**Per-subtype additions** are declared on each `EventCatalogEntry.dependsOnSlugs`. Example for `PRODUCT_LAUNCH`:

- `product-demo-station` → `av-production`
- `lead-capture-pipeline` → `registration`
- `media-press-pack` → `communications`
- `reveal-film` → `av-production`

Dependencies whose target slug isn't in the final plan are silently dropped (matches existing `PlanningServiceNormalizer.normalizeDependencies` behaviour).

### 6.7 Default risks per subtype

Each subtype gets 3-5 baseline `RiskTemplate` entries pre-linked by service slug. The AI may add brief-specific risks on top; templates are not deduplicated against AI output beyond exact-text match.

Example baselines:

- `PRODUCT_LAUNCH`: `product-demo-failure` (impact HIGH, linked to `product-demo-station`), `media-misrepresentation` (linked to `media-press-pack`), `low-qualified-leads` (linked to `lead-capture-pipeline`), `compliance-data-exposure-in-demo` (linked to `product-demo-station`).
- `AWARDS_GALA`: `awards-protocol-misorder`, `mc-no-show`, `venue-overrun-cost`.
- `BOARD_MEETING`: `confidentiality-breach`, `board-pack-distribution-failure`, `quorum-not-met`.

The full set per subtype is defined in `CorporateEventCatalog`. The implementation plan enumerates them.

## 7. Merge algorithm (baseline + AI)

`PlanningServiceNormalizer.mergeWithCatalog(generated, baseline)`:

1. **Index by slug.** Slugs come from `EventCatalogEntry.slug` (catalog) and `ServiceDef.id` (AI). Where AI output is missing an id, derive one from `serviceName` using existing `slug()` helper.
2. **Ensure every baseline entry exists.** For each baseline `EventCatalogEntry`:
   - If AI emitted a service with the same slug: keep AI's `description`, `requirements`, `deliverables`, `source`, `provider`, `scope`; backfill any missing field from catalog defaults.
   - If AI did not emit it: synthesise a `ServiceDef` from the catalog entry. Mark `source.derivedFromBrief = false`, `source.isInferred = true`, `source.needsHumanReview = true`, `source.inferenceReason = "Added from corporate event catalog baseline."`.
3. **Keep AI extras only if brief-grounded.** An AI service not in the baseline is kept only if `source.derivedFromBrief == true` AND `source.sourceText` is non-blank. Otherwise dropped with a validation warning.
4. **Status reconciliation.** A service the AI marked `NOT_APPLICABLE` keeps that status even if it's in the baseline — the brief said it doesn't apply. Mark `needsHumanReview = true` so it's surfaced.
5. **Workstream coherence.** If a baseline workstream has zero services (all marked `NOT_APPLICABLE` or none belong to it), drop the workstream. `programme-and-content` and `venue-and-space` workstreams are never dropped.

## 8. Progress

### 8.1 Service progress

```
ServiceRequirement.status         → progress %
  IDENTIFIED                       →   0
  SCOPED                           →  25
  VALIDATED                        →  50
  READY_FOR_COORDINATION           →  75
  CONFIRMED                        → 100
  REQUIRED                         →   0
  OPTIONAL                         →   0
  NOT_APPLICABLE                   →  excluded from rollup
  MISSING                          →   0
  NEEDS_REVIEW                     →  10  (intentional partial credit)
```

### 8.2 Workstream progress

Priority-weighted mean of its services' progress, excluding `NOT_APPLICABLE`:

```
weight(priority):
  CRITICAL = 4
  HIGH     = 3
  MEDIUM   = 2
  LOW      = 1

workstreamProgress = Σ (s.progress × weight(s.priority))
                   ÷ Σ weight(s.priority)
                   over s ∈ services where s.status ≠ NOT_APPLICABLE
```

If a workstream has zero in-scope services, its progress is `null` (the DTO encodes this as `null`, not `0`, so the dashboard can distinguish empty from "all zero").

### 8.3 Plan progress

Priority-weighted mean of workstream progresses, using workstream priorities. Same weighting rules.

### 8.4 Where it runs

`ProgressCalculator` is a pure-function `@Component` (no state). Called from `PlanningDashboardSnapshotService.buildSnapshot` for each service and each workstream. Values surfaced on `PlanningDashboardSnapshotResponse.ServiceNode.progressPercent`, `WorkstreamNode.progressPercent`, and `PlanOverview.planProgressPercent`. Never persisted.

## 9. Risk rollup

`RiskItem.linkedServiceIdsJson` already exists. `PlanningDashboardSnapshotService` derives per-workstream risk by joining: risk → linked services → their `workstreamId`. Two new fields on `WorkstreamNode`:

- `linkedRiskIds: List<String>` — risks whose linked services live in this workstream.
- `maxRiskImpact: Priority` — `max` over linked risks' `impact` (or `null` if no risks).

No schema change.

## 10. AI prompt change

`DeepSeekCorporateEventGateway.planGenerationSystemPrompt` becomes a template. The per-call user message now includes a new top-level field:

```json
{
  "normalization": { ... },
  "classification": { ... },
  "requiredServices": [
    { "slug": "venue", "displayName": "Venue", "category": "VENUE_AND_SPACE", "isBaseline": true },
    ...
  ],
  "requiredWorkstreams": [ ... ]
}
```

The system prompt explicitly instructs the model:

- "Produce a `ServiceDef` for every entry in `requiredServices`. Use the provided `slug` as the service `id` and the `displayName` as `serviceName`. Fill in `description`, `requirements`, `deliverables`, `provider`, `scope` from the brief."
- "Mark a required service `NOT_APPLICABLE` only when the brief explicitly says it doesn't apply."
- "You may add extra services beyond the required list ONLY if they are explicitly named in the brief. For any extra, set `source.derivedFromBrief = true` and provide non-empty `source.sourceText`."

This shifts the model's job from "decide what services exist" to "fill in the catalog with brief-grounded detail." Predictable output, brief-aware depth.

## 11. DTO changes

`PlanningDashboardSnapshotResponse`:

- `PlanOverview` adds: `Integer planProgressPercent`.
- `WorkstreamNode` adds: `Integer progressPercent` (nullable), `List<String> linkedRiskIds`, `Priority maxRiskImpact` (nullable).
- `ServiceNode` adds: `Integer progressPercent`.
- All additions are nullable / additive — no existing client breaks.

## 12. Deletion

- `CorporatePlanGenerationService.defaultServices(...)` — removed (lines 558-621 in current file).
- `CorporatePlanGenerationService.defaultWorkstreams(...)` — removed (lines 465-556). Catalog replaces it.
- `CorporatePlanGenerationService.defaultDependencies()` — removed (lines 623-641).
- `CorporatePlanGenerationService.defaultRisks()` — removed (lines 643-668).
- `CorporatePlanGenerationService.deterministicPlanGeneration(...)` — kept, but rewritten to call `catalog.requiredServices(subtype)` etc. It remains the fallback when AI returns truly empty.
- `Workstream.serviceIdsJson` column and field — removed (see §5.1).

## 13. Build sequence (for the implementation plan)

A concrete ordering. Each step is independently mergeable.

1. **Catalog types & registry.** Add `EventPlanningCatalog` interface, `EventCatalogEntry`, `WorkstreamTemplate`, `RiskTemplate`, `EventPlanningCatalogRegistry`. No callers yet.
2. **Corporate catalog impl.** Add `CorporateEventCatalog` with the §6 content. Add `applyConditionals`. Unit tests: every subtype produces a non-empty service list; baseline always present; conditionals fire correctly for representative briefs.
3. **Merge algorithm.** Add `PlanningServiceNormalizer.mergeWithCatalog`. Unit tests: AI empty → baseline only; AI partial → baseline backfilled; AI brief-grounded extra → kept; AI ungrounded extra → dropped with warning.
4. **Wire generation.** `CorporatePlanGenerationService.generatePlan` looks up the catalog via registry, passes baseline to `aiPort.generatePlan` (new field on the prompt), then calls `mergeWithCatalog` before persistence. Rewrite `deterministicPlanGeneration` to call the catalog.
5. **AI prompt update.** Update `DeepSeekCorporateEventGateway.planGenerationSystemPrompt` template + add `requiredServices` to the user message JSON.
6. **Workstream serviceIdsJson removal.** Repository method, Flyway migration, dashboard switch.
7. **Progress calculator.** New `ProgressCalculator`. Wire into `PlanningDashboardSnapshotService`. DTO additions.
8. **Risk rollup.** Snapshot service computes per-workstream risk fields.
9. **Delete dead code.** Drop the four `default*` methods and the `serviceIdsJson` plumbing.

Each step keeps the test suite green. No "big bang" rewrite.

## 14. Testing

- **Catalog unit tests** (`CorporateEventCatalogTest`): every subtype returns ≥ baseline-size services; conditionals fire on representative normalizations; per-subtype extras match this spec.
- **Merge unit tests** (`PlanningServiceNormalizerMergeTest`): the four merge cases in §7.
- **Progress unit tests** (`ProgressCalculatorTest`): each status mapping; weighted aggregation; NOT_APPLICABLE exclusion; null when workstream empty.
- **End-to-end** (existing integration test pattern): upload Lumora brief, expect ~19 services / workstreams populated / progress > 0 / risks linked to workstreams. Upload Deloitte brief, expect ~22.
- **Pluggability smoke**: a test `EventPlanningCatalog` impl for a fake `EventType` is picked up by the registry.

## 15. Risks and mitigations

- **Catalog drift over time.** The catalog will need maintenance as the corporate event domain evolves. Mitigation: catalog is in one file, well-tested, and easily PR'd.
- **AI ignores the required-services list.** Mitigation: the merge step is defensive — even if the AI returns nothing, the baseline is present.
- **Conditional triggers misfire on edge briefs.** Mitigation: keyword checks are deliberately broad-OR-narrow; `needsHumanReview = true` is set on any catalog-synthesised service so the planner sees it for confirmation.
- **`serviceIdsJson` removal breaks an unobserved consumer.** Mitigation: §5.1 audit shows four callers, all covered. Pre-merge, run a full grep one more time. Migration is one DDL line and reversible by adding the column back.

## 16. Out of scope / future

- Coordination Phase and Execution Phase progress models.
- Per-subtype budget structure templates.
- Per-subtype programme structure templates.
- Multi-language catalog (currently English-only).
- A second event package implementation (social events, etc.).
- Persisting progress for historic reporting.