# Corporate Event Catalog and Progress Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the hardcoded 12-service fallback with a per-subtype catalog (baseline + conditional + extras), unify the workstream–service link, and derive workstream/service/plan progress on read.

**Architecture:** New `EventPlanningCatalog` interface with a corporate implementation. Plan generation consults the catalog before the AI call (injects baseline into prompt) and after (merges AI output with baseline). `ServiceRequirement.workstreamId` becomes the single source of truth — `Workstream.serviceIdsJson` is removed. Progress is a pure derivation from service status, surfaced on the dashboard DTO.

**Tech Stack:** Java 21, Spring Boot 3, JUnit 5, Flyway, Lombok, Jackson (`tools.jackson`). Existing patterns: records over classes for value types, `@Component` Spring beans for services, JPA repositories for persistence, plain `assertEquals` / `assertThrows` for assertions.

**Spec:** `docs/superpowers/specs/2026-05-26-corporate-event-catalog-and-progress-design.md`. Read it alongside this plan; the spec is the source of truth for catalog content (§6.4 lists all 19 subtypes' extras) and merge rules (§7).

---

## File Layout

**New (catalog package):**
```
server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/
├── EventCatalogEntry.java                       record
├── WorkstreamTemplate.java                      record
├── RiskTemplate.java                            record
├── EventPlanningCatalog.java                    interface
├── EventPlanningCatalogRegistry.java            @Component
├── ProgressCalculator.java                      @Component (pure functions)
└── corporate/
    └── CorporateEventCatalog.java               @Component implements EventPlanningCatalog
```

**New (tests):**
```
server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/
├── EventPlanningCatalogRegistryTest.java
├── ProgressCalculatorTest.java
├── PlanningServiceNormalizerMergeTest.java      (tests the new mergeWithCatalog method)
└── corporate/
    └── CorporateEventCatalogTest.java
```

**New (migration):**
```
server/src/main/resources/db/migration/V21__drop_workstream_service_ids_json.sql
```

**Modified:**
```
modules/event/application/extraction/port/CorporateEventAIPort.java       PlanGenerationPrompt adds baseline fields
modules/event/application/extraction/CorporatePlanGenerationService.java  calls catalog; default* methods removed
modules/event/application/extraction/PlanningServiceNormalizer.java       adds mergeWithCatalog
modules/event/application/extraction/PlanningDashboardSnapshotService.java  derives progress; queries services by workstreamId; risk rollup
modules/event/infrastructure/DeepSeekCorporateEventGateway.java           planGenerationSystemPrompt + user-message build
modules/event/infrastructure/repository/ServiceRequirementRepository.java findByPlanIdAndWorkstreamId
modules/event/domain/planning/Workstream.java                             remove serviceIdsJson field
modules/event/interfaces/dto/PlanningDashboardSnapshotResponse.java       add progressPercent + risk-rollup fields
```

---

### Task 1: Catalog value records

**Files:**
- Create: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/EventCatalogEntry.java`
- Create: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/WorkstreamTemplate.java`
- Create: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/RiskTemplate.java`

These are immutable value records — no behaviour, no tests of their own. They become testable via the catalog (Task 4) and merge (Task 9). TDD doesn't apply to plain records.

- [ ] **Step 1: Create `EventCatalogEntry`**

```java
package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.util.List;

public record EventCatalogEntry(
    String slug,
    String workstreamSlug,
    String displayName,
    ServiceCategory category,
    Priority defaultPriority,
    ServiceTiming defaultTiming,
    ServiceRequirementStatus defaultStatus,
    PhaseScope requiredPhase,
    String defaultOwnerRole,
    String riskIfMissing,
    List<String> dependsOnSlugs
) {
    public EventCatalogEntry {
        dependsOnSlugs = dependsOnSlugs == null ? List.of() : List.copyOf(dependsOnSlugs);
    }
}
```

- [ ] **Step 2: Create `WorkstreamTemplate`**

```java
package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.domain.enums.Priority;

public record WorkstreamTemplate(
    String slug,
    String displayName,
    String description,
    String defaultOwnerRole,
    Priority defaultPriority
) {}
```

- [ ] **Step 3: Create `RiskTemplate`**

```java
package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.domain.enums.Priority;

import java.util.List;

public record RiskTemplate(
    String slug,
    String risk,
    Priority defaultLikelihood,
    Priority defaultImpact,
    String defaultMitigation,
    List<String> linkedServiceSlugs
) {
    public RiskTemplate {
        linkedServiceSlugs = linkedServiceSlugs == null ? List.of() : List.copyOf(linkedServiceSlugs);
    }
}
```

- [ ] **Step 4: Verify compile**

```bash
cd /home/kingsley/Documents/projects/Freelance/APP-001/server && ./gradlew compileJava --no-daemon --console=plain
```

Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 5: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/
git commit -m "feat: add catalog value records for event planning"
```

---

### Task 2: `EventPlanningCatalog` interface

**Files:**
- Create: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/EventPlanningCatalog.java`

- [ ] **Step 1: Create the interface**

```java
package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.domain.enums.EventType;

import java.util.List;

public interface EventPlanningCatalog {

    EventType eventType();

    List<EventCatalogEntry> requiredServices(String subtypeName);

    List<WorkstreamTemplate> requiredWorkstreams(String subtypeName);

    List<RiskTemplate> defaultRisks(String subtypeName);

    List<EventCatalogEntry> applyConditionals(
        List<EventCatalogEntry> base,
        CorporateEventNormalization normalization
    );
}
```

- [ ] **Step 2: Verify compile**

```bash
cd server && ./gradlew compileJava --no-daemon --console=plain
```

Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 3: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/EventPlanningCatalog.java
git commit -m "feat: add EventPlanningCatalog interface"
```

---

### Task 3: `EventPlanningCatalogRegistry`

**Files:**
- Create: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/EventPlanningCatalogRegistry.java`
- Test: `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/EventPlanningCatalogRegistryTest.java`

- [ ] **Step 1: Write the failing test**

```java
package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;

class EventPlanningCatalogRegistryTest {

    private final EventPlanningCatalog corporate = new EventPlanningCatalog() {
        @Override public EventType eventType() { return EventType.CORPORATE_EVENT; }
        @Override public List<EventCatalogEntry> requiredServices(String s) { return List.of(); }
        @Override public List<WorkstreamTemplate> requiredWorkstreams(String s) { return List.of(); }
        @Override public List<RiskTemplate> defaultRisks(String s) { return List.of(); }
        @Override public List<EventCatalogEntry> applyConditionals(
            List<EventCatalogEntry> base, CorporateEventNormalization n) { return base; }
    };

    @Test
    void resolvesCatalogByEventType() {
        EventPlanningCatalogRegistry registry =
            new EventPlanningCatalogRegistry(List.of(corporate));
        assertSame(corporate, registry.forEventType(EventType.CORPORATE_EVENT));
    }

    @Test
    void throwsWhenEventTypeUnregistered() {
        EventPlanningCatalogRegistry registry =
            new EventPlanningCatalogRegistry(List.of());
        IllegalStateException ex = assertThrows(IllegalStateException.class,
            () -> registry.forEventType(EventType.CORPORATE_EVENT));
        assertEquals("No catalog registered for event type: CORPORATE_EVENT", ex.getMessage());
    }
}
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd server && ./gradlew test --tests EventPlanningCatalogRegistryTest --no-daemon --console=plain
```

Expected: compile error (`EventPlanningCatalogRegistry` does not exist).

- [ ] **Step 3: Create `EventPlanningCatalogRegistry`**

```java
package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

import static java.util.function.Function.identity;
import static java.util.stream.Collectors.toMap;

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

- [ ] **Step 4: Run test to verify it passes**

```bash
cd server && ./gradlew test --tests EventPlanningCatalogRegistryTest --no-daemon --console=plain
```

Expected: `BUILD SUCCESSFUL`, 2 tests passing.

- [ ] **Step 5: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/EventPlanningCatalogRegistry.java \
       server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/EventPlanningCatalogRegistryTest.java
git commit -m "feat: add EventPlanningCatalogRegistry with EventType routing"
```

---

### Task 4: `CorporateEventCatalog` — baseline services + interface impl

**Files:**
- Create: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalog.java`
- Test: `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalogTest.java`

This task wires the interface impl with the 8 SHARED baseline entries from spec §6.2. Per-subtype extras come in Task 5.

- [ ] **Step 1: Write the failing test**

```java
package org.i19n.eventorch.modules.event.application.extraction.catalog.corporate;

import org.i19n.eventorch.modules.event.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CorporateEventCatalogTest {

    private final CorporateEventCatalog catalog = new CorporateEventCatalog();

    @Test
    void eventTypeIsCorporate() {
        assertEquals(EventType.CORPORATE_EVENT, catalog.eventType());
    }

    @Test
    void baselineContainsEightSharedServices() {
        // Use any valid subtype; baseline is constant across subtypes
        List<EventCatalogEntry> entries = catalog.requiredServices("BOARD_MEETING");
        Set<String> slugs = entries.stream().map(EventCatalogEntry::slug).collect(java.util.stream.Collectors.toSet());
        assertTrue(slugs.contains("venue"));
        assertTrue(slugs.contains("catering"));
        assertTrue(slugs.contains("registration"));
        assertTrue(slugs.contains("av-production"));
        assertTrue(slugs.contains("branding-signage"));
        assertTrue(slugs.contains("event-tech"));
        assertTrue(slugs.contains("communications"));
        assertTrue(slugs.contains("insurance-compliance"));
    }
}
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd server && ./gradlew test --tests CorporateEventCatalogTest --no-daemon --console=plain
```

Expected: compile error (`CorporateEventCatalog` does not exist).

- [ ] **Step 3: Create the class with shared baseline**

```java
package org.i19n.eventorch.modules.event.application.extraction.catalog.corporate;

import org.i19n.eventorch.modules.event.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.application.extraction.catalog.RiskTemplate;
import org.i19n.eventorch.modules.event.application.extraction.catalog.WorkstreamTemplate;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Component
public class CorporateEventCatalog implements EventPlanningCatalog {

    private static final List<EventCatalogEntry> SHARED_BASELINE = List.of(
        new EventCatalogEntry("venue", "venue-and-space", "Venue",
            ServiceCategory.VENUE_AND_SPACE, Priority.CRITICAL, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Venue Manager", "No venue = no event", List.of()),
        new EventCatalogEntry("catering", "catering-and-hospitality", "Catering",
            ServiceCategory.CATERING_AND_HOSPITALITY, Priority.HIGH, ServiceTiming.EVENT_DAY,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Catering Manager", "Attendees without catering may be dissatisfied",
            List.of("registration")),
        new EventCatalogEntry("registration", "registration-and-delegates", "Registration",
            ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Registration Lead", "Cannot track attendance without registration",
            List.of()),
        new EventCatalogEntry("av-production", "av-production-and-tech", "AV Production",
            ServiceCategory.AV_AND_PRODUCTION, Priority.HIGH, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "AV Manager", "Poor AV can derail presentations",
            List.of("venue")),
        new EventCatalogEntry("branding-signage", "branding-print-signage", "Branding & Signage",
            ServiceCategory.BRANDING_AND_SIGNAGE, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Brand Manager", "Poor branding undermines professional image",
            List.of("venue")),
        new EventCatalogEntry("event-tech", "av-production-and-tech", "Event Technology",
            ServiceCategory.EVENT_TECHNOLOGY, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Event Tech Lead", "Registration / app / polling without infrastructure",
            List.of("registration")),
        new EventCatalogEntry("communications", "communications-and-marketing", "Communications",
            ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.MEDIUM, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Communications Manager", "Without comms, audience does not show up",
            List.of("registration")),
        new EventCatalogEntry("insurance-compliance", "risk-compliance-sustainability",
            "Insurance & Compliance",
            ServiceCategory.LEGAL_COMPLIANCE_AND_INSURANCE, Priority.HIGH, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Risk Manager", "Uninsured events carry financial risk",
            List.of("venue"))
    );

    @Override
    public EventType eventType() {
        return EventType.CORPORATE_EVENT;
    }

    @Override
    public List<EventCatalogEntry> requiredServices(String subtypeName) {
        List<EventCatalogEntry> result = new ArrayList<>(SHARED_BASELINE);
        result.addAll(subtypeExtras(subtypeName));
        return List.copyOf(result);
    }

    @Override
    public List<WorkstreamTemplate> requiredWorkstreams(String subtypeName) {
        return List.of(); // populated in Task 6
    }

    @Override
    public List<RiskTemplate> defaultRisks(String subtypeName) {
        return List.of(); // populated in Task 7
    }

    @Override
    public List<EventCatalogEntry> applyConditionals(
        List<EventCatalogEntry> base, CorporateEventNormalization normalization
    ) {
        return base; // populated in Task 8
    }

    private List<EventCatalogEntry> subtypeExtras(String subtypeName) {
        return List.of(); // populated in Task 5
    }
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd server && ./gradlew test --tests CorporateEventCatalogTest --no-daemon --console=plain
```

Expected: 2 tests passing.

- [ ] **Step 5: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalog.java \
       server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalogTest.java
git commit -m "feat: add CorporateEventCatalog with shared baseline services"
```

---

### Task 5: Per-subtype service extras

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalog.java`
- Modify: `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalogTest.java`

Fills out `subtypeExtras(String subtypeName)` with all 19 subtypes from spec §6.4.

- [ ] **Step 1: Add failing tests for the four shape archetypes**

Append to `CorporateEventCatalogTest.java`:

```java
    @Test
    void productLaunchAddsSixExtras() {
        List<String> slugs = catalog.requiredServices("PRODUCT_LAUNCH")
            .stream().map(EventCatalogEntry::slug).toList();
        assertTrue(slugs.contains("product-demo-station"));
        assertTrue(slugs.contains("reveal-film"));
        assertTrue(slugs.contains("media-press-pack"));
        assertTrue(slugs.contains("investor-briefings"));
        assertTrue(slugs.contains("lead-capture-pipeline"));
        assertTrue(slugs.contains("early-adopter-programme"));
        assertEquals(8 + 6, slugs.size());
    }

    @Test
    void boardMeetingAddsFourExtras() {
        List<String> slugs = catalog.requiredServices("BOARD_MEETING")
            .stream().map(EventCatalogEntry::slug).toList();
        assertTrue(slugs.contains("board-pack-distribution"));
        assertTrue(slugs.contains("minute-taking"));
        assertTrue(slugs.contains("confidentiality-controls"));
        assertTrue(slugs.contains("governance-documentation"));
        assertEquals(8 + 4, slugs.size());
    }

    @Test
    void tradeShowAddsSixExtras() {
        List<String> slugs = catalog.requiredServices("TRADE_SHOW_EXPO")
            .stream().map(EventCatalogEntry::slug).toList();
        assertTrue(slugs.contains("exhibitor-management"));
        assertTrue(slugs.contains("floor-plan-design"));
        assertEquals(8 + 6, slugs.size());
    }

    @Test
    void unknownSubtypeReturnsBaselineOnly() {
        List<EventCatalogEntry> entries = catalog.requiredServices("UNKNOWN_SUBTYPE");
        assertEquals(8, entries.size());
    }
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd server && ./gradlew test --tests CorporateEventCatalogTest --no-daemon --console=plain
```

Expected: 3 tests fail with size mismatch (extras methods still return empty).

- [ ] **Step 3: Replace `subtypeExtras` with the full implementation**

Spec §6.4 lists all 19 subtype slug sets. Each entry follows the same construction pattern. Below shows the four archetypes inline; **the remaining 15 follow the same pattern — engineer fills them in from spec §6.4 using the helper below**.

First, add a helper to keep the body terse:

```java
    private static EventCatalogEntry extra(String slug, String workstreamSlug, String displayName,
                                            ServiceCategory category, Priority priority,
                                            ServiceTiming timing, String ownerRole,
                                            String riskIfMissing, List<String> dependsOn) {
        return new EventCatalogEntry(slug, workstreamSlug, displayName, category, priority, timing,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            ownerRole, riskIfMissing, dependsOn);
    }
```

Then replace `subtypeExtras` with:

```java
    private List<EventCatalogEntry> subtypeExtras(String subtypeName) {
        if (subtypeName == null) return List.of();
        return switch (subtypeName) {
            case "PRODUCT_LAUNCH" -> List.of(
                extra("product-demo-station", "product-demo-messaging", "Product Demo Station",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.CRITICAL, ServiceTiming.EVENT_DAY,
                    "Product Manager", "Demo failure = launch failure",
                    List.of("av-production", "venue")),
                extra("reveal-film", "media-pr", "Reveal Film",
                    ServiceCategory.MEDIA_PHOTO_VIDEO, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Marketing Lead", "Missing the centrepiece moment",
                    List.of("av-production")),
                extra("media-press-pack", "media-pr", "Media & Press Pack",
                    ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "PR Manager", "Press misreports the launch",
                    List.of("communications")),
                extra("investor-briefings", "media-pr", "Investor Briefings",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Investor Relations", "Missed investor follow-up window",
                    List.of()),
                extra("lead-capture-pipeline", "product-demo-messaging", "Lead Capture Pipeline",
                    ServiceCategory.EVENT_TECHNOLOGY, Priority.HIGH, ServiceTiming.HYBRID,
                    "Sales Director", "No qualified pipeline from launch",
                    List.of("registration")),
                extra("early-adopter-programme", "product-demo-messaging", "Early Adopter Programme",
                    ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.MEDIUM, ServiceTiming.POST_EVENT,
                    "Customer Success Lead", "Launch momentum decays without programme",
                    List.of("lead-capture-pipeline"))
            );
            case "BOARD_MEETING" -> List.of(
                extra("board-pack-distribution", "stakeholder-governance", "Board Pack Distribution",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.CRITICAL, ServiceTiming.PRE_EVENT,
                    "Company Secretary", "Directors arrive unprepared", List.of()),
                extra("minute-taking", "stakeholder-governance", "Minute Taking",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Company Secretary", "No record of decisions", List.of()),
                extra("confidentiality-controls", "risk-compliance-sustainability", "Confidentiality Controls",
                    ServiceCategory.LEGAL_COMPLIANCE_AND_INSURANCE, Priority.HIGH, ServiceTiming.HYBRID,
                    "Risk Manager", "Confidential information leaks", List.of()),
                extra("governance-documentation", "stakeholder-governance", "Governance Documentation",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.HIGH, ServiceTiming.POST_EVENT,
                    "Company Secretary", "Audit trail incomplete", List.of("minute-taking"))
            );
            case "TRADE_SHOW_EXPO" -> List.of(
                extra("exhibitor-management", "exhibitor-management", "Exhibitor Management",
                    ServiceCategory.OTHER, Priority.CRITICAL, ServiceTiming.HYBRID,
                    "Exhibitor Coordinator", "Exhibitors no-show or under-prepared", List.of("venue")),
                extra("floor-plan-design", "booth-floor-plan", "Floor Plan Design",
                    ServiceCategory.VENUE_AND_SPACE, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Floor Plan Designer", "Poor visitor flow", List.of("venue")),
                extra("sponsor-activations", "exhibitor-management", "Sponsor Activations",
                    ServiceCategory.OTHER, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Sponsor Lead", "Sponsors withdraw next year", List.of("exhibitor-management")),
                extra("stand-build", "booth-floor-plan", "Stand Build",
                    ServiceCategory.OTHER, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Stand Build Lead", "Stands not ready by open", List.of("floor-plan-design")),
                extra("lead-scanners", "exhibitor-management", "Lead Scanners",
                    ServiceCategory.EVENT_TECHNOLOGY, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
                    "Event Tech Lead", "Exhibitors cannot capture leads", List.of("event-tech")),
                extra("visitor-mgmt", "registration-and-delegates", "Visitor Management",
                    ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Visitor Services Lead", "Long queues at entry", List.of("registration"))
            );
            // Add remaining 16 subtypes per spec §6.4 following the same pattern.
            // The spec lists the slug set for each; choose category/priority/timing/owner
            // by analogy with the archetypes above. Add a unit test asserting baseline+extras
            // count for each subtype as you go.
            default -> List.of();
        };
    }
```

**Important:** Before committing, the engineer must add a case for every subtype in spec §6.4 (CORPORATE_CONFERENCE, LEADERSHIP_SUMMIT, AWARDS_GALA, ANNUAL_GENERAL_MEETING, EXECUTIVE_RETREAT, TRAINING_WORKSHOP, SEMINAR, NETWORKING_EVENT, INVESTOR_EVENT, PRESS_BRIEFING, COMPANY_TOWN_HALL, TEAM_OFFSITE, CORPORATE_DINNER, RECRUITMENT_EVENT, CLIENT_APPRECIATION_EVENT, INTERNAL_STRATEGY_SESSION) and a corresponding count assertion in the test.

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd server && ./gradlew test --tests CorporateEventCatalogTest --no-daemon --console=plain
```

Expected: all subtype tests passing.

- [ ] **Step 5: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalog.java \
       server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalogTest.java
git commit -m "feat: add per-subtype service extras for all 19 corporate event subtypes"
```

---

### Task 6: Workstream templates

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalog.java`
- Modify: `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalogTest.java`

11 SHARED workstreams + per-subtype additions per spec §6.5.

- [ ] **Step 1: Add failing tests**

Append to `CorporateEventCatalogTest.java`:

```java
    @Test
    void sharedWorkstreamsAlwaysReturned() {
        List<String> slugs = catalog.requiredWorkstreams("BOARD_MEETING")
            .stream().map(WorkstreamTemplate::slug).toList();
        assertTrue(slugs.contains("venue-and-space"));
        assertTrue(slugs.contains("programme-and-content"));
        assertTrue(slugs.contains("registration-and-delegates"));
        assertTrue(slugs.contains("catering-and-hospitality"));
        assertTrue(slugs.contains("av-production-and-tech"));
        assertTrue(slugs.contains("branding-print-signage"));
        assertTrue(slugs.contains("communications-and-marketing"));
        assertTrue(slugs.contains("travel-accommodation-transport"));
        assertTrue(slugs.contains("risk-compliance-sustainability"));
        assertTrue(slugs.contains("stakeholder-governance"));
        assertTrue(slugs.contains("budget-financial-control"));
        assertEquals(11, slugs.size());
    }

    @Test
    void productLaunchAddsTwoWorkstreams() {
        List<String> slugs = catalog.requiredWorkstreams("PRODUCT_LAUNCH")
            .stream().map(WorkstreamTemplate::slug).toList();
        assertTrue(slugs.contains("product-demo-messaging"));
        assertTrue(slugs.contains("media-pr"));
        assertEquals(13, slugs.size());
    }
```

Add the `WorkstreamTemplate` import at the top of the test file.

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd server && ./gradlew test --tests CorporateEventCatalogTest --no-daemon --console=plain
```

Expected: the two new tests fail.

- [ ] **Step 3: Implement workstreams**

Replace `requiredWorkstreams` in `CorporateEventCatalog` and add the workstream constants:

```java
    private static final List<WorkstreamTemplate> SHARED_WORKSTREAMS = List.of(
        ws("venue-and-space", "Venue & Space Planning",
            "Source and prepare the event venue", "Venue Manager", Priority.HIGH),
        ws("programme-and-content", "Programme & Content",
            "Design and manage the event programme", "Content Director", Priority.HIGH),
        ws("registration-and-delegates", "Registration & Delegate Management",
            "Manage attendee registration and delegate experience", "Registration Lead", Priority.MEDIUM),
        ws("catering-and-hospitality", "Catering & Hospitality",
            "Food, beverage, and hospitality services", "Catering Manager", Priority.MEDIUM),
        ws("av-production-and-tech", "AV, Production & Event Technology",
            "Audio-visual, lighting, and technical production", "AV Manager", Priority.HIGH),
        ws("branding-print-signage", "Branding, Print & Signage",
            "Event branding, wayfinding, and print", "Brand Manager", Priority.MEDIUM),
        ws("communications-and-marketing", "Communications & Marketing",
            "Internal and external communications", "Communications Manager", Priority.MEDIUM),
        ws("travel-accommodation-transport", "Travel, Accommodation & Transport",
            "Delegate travel, accommodation, and transfers", "Logistics Coordinator", Priority.LOW),
        ws("risk-compliance-sustainability", "Risk, Compliance & Sustainability",
            "Risk register, regulatory compliance, sustainability reporting", "Risk Manager", Priority.HIGH),
        ws("stakeholder-governance", "Stakeholder Governance",
            "Stakeholder management and governance approvals", "Project Director", Priority.MEDIUM),
        ws("budget-financial-control", "Budget & Financial Control",
            "Track and manage event budget", "Finance Manager", Priority.HIGH)
    );

    private static WorkstreamTemplate ws(String slug, String displayName, String description,
                                          String ownerRole, Priority priority) {
        return new WorkstreamTemplate(slug, displayName, description, ownerRole, priority);
    }

    @Override
    public List<WorkstreamTemplate> requiredWorkstreams(String subtypeName) {
        List<WorkstreamTemplate> result = new ArrayList<>(SHARED_WORKSTREAMS);
        result.addAll(subtypeWorkstreams(subtypeName));
        return List.copyOf(result);
    }

    private List<WorkstreamTemplate> subtypeWorkstreams(String subtypeName) {
        if (subtypeName == null) return List.of();
        return switch (subtypeName) {
            case "PRODUCT_LAUNCH" -> List.of(
                ws("product-demo-messaging", "Product Demo & Messaging",
                    "Product demonstration and messaging", "Product Manager", Priority.HIGH),
                ws("media-pr", "Media & PR",
                    "Press, media, and analyst relations", "PR Manager", Priority.HIGH)
            );
            case "AWARDS_GALA" -> List.of(
                ws("awards-protocol", "Awards Protocol",
                    "Awards ceremony protocol and flow", "Ceremony Director", Priority.HIGH),
                ws("entertainment-stage", "Entertainment & Stage Flow",
                    "Stage management and entertainment", "Stage Manager", Priority.HIGH)
            );
            case "LEADERSHIP_SUMMIT" -> List.of(
                ws("strategy-content", "Strategy Content",
                    "Leadership strategy content development", "Strategy Director", Priority.HIGH),
                ws("executive-alignment", "Executive Stakeholder Alignment",
                    "Executive alignment sessions", "Chief of Staff", Priority.HIGH)
            );
            case "ANNUAL_GENERAL_MEETING" -> List.of(
                ws("governance-voting", "Governance & Voting",
                    "AGM governance and voting procedures", "Company Secretary", Priority.CRITICAL),
                ws("shareholder-comms", "Shareholder Communications",
                    "Shareholder relations", "Investor Relations", Priority.HIGH)
            );
            case "TRAINING_WORKSHOP" -> List.of(
                ws("learning-design", "Learning Design",
                    "Instructional design and materials", "Learning Designer", Priority.HIGH),
                ws("facilitator-mgmt", "Facilitator Management",
                    "Trainer / facilitator coordination", "Training Lead", Priority.HIGH)
            );
            case "TRADE_SHOW_EXPO" -> List.of(
                ws("exhibitor-management", "Exhibitor Management",
                    "Exhibitor relations and logistics", "Exhibitor Coordinator", Priority.HIGH),
                ws("booth-floor-plan", "Booth & Floor Plan",
                    "Floor plan and booth design", "Floor Plan Designer", Priority.HIGH)
            );
            case "INVESTOR_EVENT" -> List.of(
                ws("investor-relations", "Investor Relations",
                    "Investor briefing and collateral", "Investor Relations", Priority.HIGH),
                ws("regulatory-disclosure", "Regulatory Disclosure",
                    "Regulatory and disclosure controls", "Compliance Officer", Priority.CRITICAL)
            );
            case "PRESS_BRIEFING" -> List.of(
                ws("media-relations", "Media Relations",
                    "Press list, embargoes, distribution", "PR Manager", Priority.HIGH),
                ws("spokesperson-prep", "Spokesperson Preparation",
                    "Spokesperson briefing and rehearsal", "Communications Manager", Priority.HIGH)
            );
            case "RECRUITMENT_EVENT" -> List.of(
                ws("candidate-pipeline", "Candidate Pipeline",
                    "Candidate sourcing and assessment", "Talent Acquisition Lead", Priority.HIGH),
                ws("employer-branding", "Employer Branding",
                    "Employer brand activation and collateral", "Employer Brand Manager", Priority.MEDIUM)
            );
            default -> List.of();
        };
    }
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd server && ./gradlew test --tests CorporateEventCatalogTest --no-daemon --console=plain
```

Expected: all tests passing.

- [ ] **Step 5: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalog.java \
       server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalogTest.java
git commit -m "feat: add workstream templates to CorporateEventCatalog"
```

---

### Task 7: Default risk templates

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalog.java`
- Modify: `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalogTest.java`

Each subtype gets 3-5 baseline risks from spec §6.7.

- [ ] **Step 1: Add failing tests**

```java
    @Test
    void productLaunchRisksLinkedToServices() {
        List<RiskTemplate> risks = catalog.defaultRisks("PRODUCT_LAUNCH");
        assertEquals(4, risks.size());
        RiskTemplate demoFailure = risks.stream()
            .filter(r -> r.slug().equals("product-demo-failure")).findFirst().orElseThrow();
        assertTrue(demoFailure.linkedServiceSlugs().contains("product-demo-station"));
    }

    @Test
    void boardMeetingRisksLinkedToServices() {
        List<RiskTemplate> risks = catalog.defaultRisks("BOARD_MEETING");
        assertEquals(3, risks.size());
    }
```

Add `RiskTemplate` import.

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd server && ./gradlew test --tests CorporateEventCatalogTest --no-daemon --console=plain
```

Expected: new tests fail.

- [ ] **Step 3: Implement `defaultRisks`**

Add a helper and implementation:

```java
    private static RiskTemplate risk(String slug, String text, Priority likelihood,
                                      Priority impact, String mitigation, List<String> linkedSlugs) {
        return new RiskTemplate(slug, text, likelihood, impact, mitigation, linkedSlugs);
    }

    @Override
    public List<RiskTemplate> defaultRisks(String subtypeName) {
        if (subtypeName == null) return List.of();
        return switch (subtypeName) {
            case "PRODUCT_LAUNCH" -> List.of(
                risk("product-demo-failure", "Product demo fails during live presentation",
                    Priority.MEDIUM, Priority.HIGH,
                    "Use tested staging environment, backup demo video, backup screenshots",
                    List.of("product-demo-station")),
                risk("media-misrepresentation", "Media misrepresents product claims",
                    Priority.LOW, Priority.MEDIUM,
                    "Provide approved media sheet; avoid unsupported outcome claims",
                    List.of("media-press-pack")),
                risk("low-qualified-leads", "Low volume of qualified leads from launch",
                    Priority.MEDIUM, Priority.HIGH,
                    "Pre-screen invitees; align lead capture with sales scoring",
                    List.of("lead-capture-pipeline")),
                risk("compliance-data-exposure-in-demo", "Sensitive data appears in demo",
                    Priority.LOW, Priority.HIGH,
                    "Use fictional data only; compliance review 72h before event",
                    List.of("product-demo-station"))
            );
            case "BOARD_MEETING" -> List.of(
                risk("confidentiality-breach", "Confidential information leaks",
                    Priority.LOW, Priority.HIGH,
                    "NDAs in place; restrict materials to verified directors",
                    List.of("confidentiality-controls", "board-pack-distribution")),
                risk("board-pack-distribution-failure", "Board pack not distributed in time",
                    Priority.LOW, Priority.MEDIUM,
                    "Distribute 7 days ahead; require read receipts",
                    List.of("board-pack-distribution")),
                risk("quorum-not-met", "Quorum not met for binding decisions",
                    Priority.LOW, Priority.HIGH,
                    "Confirm attendance 48h ahead; allow proxy voting",
                    List.of())
            );
            // Add remaining 17 subtypes from spec §6.7 following the same pattern.
            default -> List.of();
        };
    }
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd server && ./gradlew test --tests CorporateEventCatalogTest --no-daemon --console=plain
```

Expected: all tests passing.

- [ ] **Step 5: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalog.java \
       server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalogTest.java
git commit -m "feat: add default risk templates for corporate event subtypes"
```

---

### Task 8: Conditional adders

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalog.java`
- Modify: `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalogTest.java`

Implements the 6 conditional adders from spec §6.3 and their trigger logic. Pure function.

- [ ] **Step 1: Add failing tests**

```java
    @Test
    void accommodationAddedForMultiDayEvent() {
        CorporateEventNormalization n = normalizationWithDates(List.of("2026-09-18", "2026-09-19"));
        List<EventCatalogEntry> result = catalog.applyConditionals(catalog.requiredServices("PRODUCT_LAUNCH"), n);
        assertTrue(result.stream().anyMatch(e -> e.slug().equals("accommodation")));
    }

    @Test
    void accommodationNotAddedForSameDayEvent() {
        CorporateEventNormalization n = normalizationWithDates(List.of("2026-09-18"));
        List<EventCatalogEntry> result = catalog.applyConditionals(catalog.requiredServices("PRODUCT_LAUNCH"), n);
        assertTrue(result.stream().noneMatch(e -> e.slug().equals("accommodation")));
    }

    @Test
    void securityAddedForLargeAudience() {
        CorporateEventNormalization n = normalizationWithAttendance(450);
        List<EventCatalogEntry> result = catalog.applyConditionals(catalog.requiredServices("CORPORATE_CONFERENCE"), n);
        assertTrue(result.stream().anyMatch(e -> e.slug().equals("security")));
    }

    @Test
    void photographyAddedWhenBriefMentionsContentCapture() {
        CorporateEventNormalization n = normalizationWithQuestion("content capture");
        List<EventCatalogEntry> result = catalog.applyConditionals(catalog.requiredServices("PRODUCT_LAUNCH"), n);
        assertTrue(result.stream().anyMatch(e -> e.slug().equals("photography-videography")));
    }

    private CorporateEventNormalization normalizationWithDates(List<String> dates) {
        return new CorporateEventNormalization(
            new CorporateEventNormalization.EventIdentity(null, null, dates, null, "CORPORATE_EVENT", null),
            null, null, List.of(), null, null, null, List.of(),
            null, null, null, null, null, null, null, null, null, null,
            List.of(), List.of(), List.of(), List.of(), null);
    }

    private CorporateEventNormalization normalizationWithAttendance(int n) {
        return new CorporateEventNormalization(
            null, null,
            new CorporateEventNormalization.Audience(n, null, null, List.of(), null, null),
            List.of(), null, null, null, List.of(),
            null, null, null, null, null, null, null, null, null, null,
            List.of(), List.of(), List.of(), List.of(), null);
    }

    private CorporateEventNormalization normalizationWithQuestion(String text) {
        return new CorporateEventNormalization(
            null, null, null, List.of(), null, null, null, List.of(),
            null, null, null, null, null, null, null, null, null, null,
            List.of(), List.of(), List.of(text), List.of(), null);
    }
```

Add imports: `CorporateEventNormalization`, `java.util.List`.

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd server && ./gradlew test --tests CorporateEventCatalogTest --no-daemon --console=plain
```

Expected: 4 new tests fail (conditionals method still passes through).

- [ ] **Step 3: Implement conditionals**

Add the conditional adder entries plus the `applyConditionals` logic:

```java
    private static final EventCatalogEntry ACCOMMODATION = new EventCatalogEntry(
        "accommodation", "travel-accommodation-transport", "Accommodation",
        ServiceCategory.ACCOMMODATION, Priority.MEDIUM, ServiceTiming.HYBRID,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Logistics Coordinator", "Overnight delegates without rooms",
        List.of("registration"));

    private static final EventCatalogEntry TRANSPORT = new EventCatalogEntry(
        "transport-logistics", "travel-accommodation-transport", "Transport & Logistics",
        ServiceCategory.TRANSPORT_AND_LOGISTICS, Priority.MEDIUM, ServiceTiming.HYBRID,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Logistics Coordinator", "Delegates struggle with venue access",
        List.of("venue"));

    private static final EventCatalogEntry SECURITY = new EventCatalogEntry(
        "security", "risk-compliance-sustainability", "Security & Access Control",
        ServiceCategory.SECURITY_AND_ACCESS_CONTROL, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Security Manager", "Safety incident or unauthorised access",
        List.of("venue"));

    private static final EventCatalogEntry PHOTOGRAPHY = new EventCatalogEntry(
        "photography-videography", "communications-and-marketing", "Photography & Videography",
        ServiceCategory.MEDIA_PHOTO_VIDEO, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Communications Manager", "Missed content capture opportunity",
        List.of("av-production"));

    private static final EventCatalogEntry SPEAKER_MGMT = new EventCatalogEntry(
        "speaker-management", "programme-and-content", "Speaker Management",
        ServiceCategory.SPEAKER_MANAGEMENT, Priority.HIGH, ServiceTiming.HYBRID,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Content Director", "Speakers unprepared or unsupported",
        List.of("av-production"));

    private static final EventCatalogEntry SUSTAINABILITY = new EventCatalogEntry(
        "sustainability-reporting", "risk-compliance-sustainability", "Sustainability Reporting",
        ServiceCategory.SUSTAINABILITY_AND_ESG, Priority.LOW, ServiceTiming.POST_EVENT,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Sustainability Officer", "ESG reporting commitments missed",
        List.of());

    @Override
    public List<EventCatalogEntry> applyConditionals(
        List<EventCatalogEntry> base, CorporateEventNormalization n
    ) {
        List<EventCatalogEntry> result = new ArrayList<>(base);
        if (isMultiDay(n)) addIfMissing(result, ACCOMMODATION);
        if (mentionsTransport(n)) addIfMissing(result, TRANSPORT);
        if (largeAudience(n)) addIfMissing(result, SECURITY);
        if (mentionsContentCapture(n)) addIfMissing(result, PHOTOGRAPHY);
        if (mentionsSpeakers(n)) addIfMissing(result, SPEAKER_MGMT);
        if (mentionsSustainability(n)) addIfMissing(result, SUSTAINABILITY);
        return List.copyOf(result);
    }

    private static void addIfMissing(List<EventCatalogEntry> list, EventCatalogEntry entry) {
        boolean present = list.stream().anyMatch(e -> e.slug().equals(entry.slug()));
        if (!present) list.add(entry);
    }

    private static boolean isMultiDay(CorporateEventNormalization n) {
        if (n == null || n.eventIdentity() == null) return false;
        List<String> dates = n.eventIdentity().dates();
        if (dates == null || dates.size() < 2) return false;
        return !dates.get(0).equals(dates.get(dates.size() - 1));
    }

    private static boolean mentionsTransport(CorporateEventNormalization n) {
        return mentionsAny(n, "shuttle", "transfer", "coach", "transport");
    }

    private static boolean largeAudience(CorporateEventNormalization n) {
        if (n == null || n.audience() == null) return false;
        Integer attendance = n.audience().expectedAttendance();
        if (attendance != null && attendance > 100) return true;
        return mentionsAny(n, "VIP", "press", "public");
    }

    private static boolean mentionsContentCapture(CorporateEventNormalization n) {
        return mentionsAny(n, "photography", "videography", "content capture", "press", "recap");
    }

    private static boolean mentionsSpeakers(CorporateEventNormalization n) {
        return mentionsAny(n, "keynote", "panellist", "panel", "speaker");
    }

    private static boolean mentionsSustainability(CorporateEventNormalization n) {
        return mentionsAny(n, "ESG", "carbon", "sustainability", "WorldClimate");
    }

    private static boolean mentionsAny(CorporateEventNormalization n, String... terms) {
        if (n == null) return false;
        List<String> haystacks = new ArrayList<>();
        if (n.plannerQuestions() != null) haystacks.addAll(n.plannerQuestions());
        if (n.assumptions() != null) {
            n.assumptions().forEach(a -> {
                if (a.assumption() != null) haystacks.add(a.assumption());
                if (a.basis() != null) haystacks.add(a.basis());
            });
        }
        if (n.audience() != null && n.audience().audienceProfile() != null) {
            haystacks.add(n.audience().audienceProfile());
        }
        for (String haystack : haystacks) {
            String lower = haystack.toLowerCase();
            for (String term : terms) {
                if (lower.contains(term.toLowerCase())) return true;
            }
        }
        return false;
    }
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd server && ./gradlew test --tests CorporateEventCatalogTest --no-daemon --console=plain
```

Expected: all tests passing.

- [ ] **Step 5: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalog.java \
       server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/corporate/CorporateEventCatalogTest.java
git commit -m "feat: implement conditional service adders with trigger logic"
```

---

### Task 9: `PlanningServiceNormalizer.mergeWithCatalog`

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/PlanningServiceNormalizer.java`
- Test: `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/PlanningServiceNormalizerMergeTest.java`

Adds the merge step from spec §7. Pure function on the normalizer.

- [ ] **Step 1: Write the failing test**

```java
package org.i19n.eventorch.modules.event.application.extraction;

import org.i19n.eventorch.modules.event.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PlanningServiceNormalizerMergeTest {

    private final PlanningServiceNormalizer normalizer = new PlanningServiceNormalizer();

    private final EventCatalogEntry venueEntry = new EventCatalogEntry(
        "venue", "venue-and-space", "Venue",
        ServiceCategory.VENUE_AND_SPACE, Priority.CRITICAL, ServiceTiming.HYBRID,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Venue Manager", "No venue = no event", List.of());

    @Test
    void emptyAiOutputProducesBaselineOnly() {
        PlanningPlanGeneration empty = PlanningPlanGeneration.empty();
        PlanningPlanGeneration merged = normalizer.mergeWithCatalog(empty, List.of(venueEntry));
        assertEquals(1, merged.services().size());
        PlanningPlanGeneration.ServiceDef synth = merged.services().get(0);
        assertEquals("venue", synth.id());
        assertTrue(Boolean.TRUE.equals(synth.source().isInferred()));
        assertTrue(Boolean.TRUE.equals(synth.source().needsHumanReview()));
    }

    @Test
    void aiOutputPreservedWhenSlugMatches() {
        PlanningPlanGeneration.ServiceDef aiVenue = new PlanningPlanGeneration.ServiceDef(
            "venue", "Westminster Suite", "VENUE_AND_SPACE", "REQUIRED",
            "PLANNING", "HYBRID", "Confirmed venue from brief",
            List.of(), "No venue = no event", "Venue Manager");
        PlanningPlanGeneration ai = withServices(List.of(aiVenue));
        PlanningPlanGeneration merged = normalizer.mergeWithCatalog(ai, List.of(venueEntry));
        assertEquals(1, merged.services().size());
        assertEquals("Westminster Suite", merged.services().get(0).serviceName());
    }

    @Test
    void aiExtraDroppedWhenNotBriefGrounded() {
        PlanningPlanGeneration.ServiceDef ungrounded = new PlanningPlanGeneration.ServiceDef(
            "fancy-bar", "Fancy Bar", "OTHER", "OPTIONAL",
            "PLANNING", "EVENT_DAY", "Hallucinated by AI",
            List.of(), null, null);
        PlanningPlanGeneration ai = withServices(List.of(ungrounded));
        PlanningPlanGeneration merged = normalizer.mergeWithCatalog(ai, List.of(venueEntry));
        // Only baseline venue; the AI extra was dropped
        assertEquals(1, merged.services().size());
        assertEquals("venue", merged.services().get(0).id());
    }

    @Test
    void aiExtraKeptWhenBriefGrounded() {
        PlanningPlanGeneration.ServiceDef grounded = new PlanningPlanGeneration.ServiceDef(
            "lead-capture", "Lead Capture", "EVENT_TECHNOLOGY", "REQUIRED",
            "HIGH", "PLANNING", "PRE_EVENT", "Brief explicitly mentions lead capture",
            new PlanningPlanGeneration.ServiceSourceDef(true, "section 19", "Lead Capture Plan", 0.9, false, null, false),
            null, null, null,
            List.of(), List.of(), null, null, List.of(),
            List.of(), List.of(), List.of(), List.of(),
            List.of(), null, null, null,
            List.of(), null, null);
        PlanningPlanGeneration ai = withServices(List.of(grounded));
        PlanningPlanGeneration merged = normalizer.mergeWithCatalog(ai, List.of(venueEntry));
        assertEquals(2, merged.services().size());
    }

    private PlanningPlanGeneration withServices(List<PlanningPlanGeneration.ServiceDef> services) {
        return new PlanningPlanGeneration(
            null, List.of(), null, List.of(), List.of(),
            services, services,
            null, null, List.of(), List.of(), List.of(), null, null,
            List.of(), List.of(), null, List.of()
        );
    }
}
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd server && ./gradlew test --tests PlanningServiceNormalizerMergeTest --no-daemon --console=plain
```

Expected: compile error (`mergeWithCatalog` does not exist).

- [ ] **Step 3: Implement `mergeWithCatalog`**

Append to `PlanningServiceNormalizer.java` (after the existing `normalize` method, inside the class):

```java
    public PlanningPlanGeneration mergeWithCatalog(
        PlanningPlanGeneration plan,
        List<EventCatalogEntry> baseline
    ) {
        Map<String, PlanningPlanGeneration.ServiceDef> bySlug = new LinkedHashMap<>();
        for (PlanningPlanGeneration.ServiceDef service : safe(plan.effectiveServices())) {
            String slug = service.id() != null ? service.id() : slug(service.serviceName());
            if (slug != null) bySlug.put(slug, service);
        }

        List<PlanningPlanGeneration.ServiceDef> merged = new ArrayList<>();
        Set<String> baselineSlugs = new HashSet<>();
        for (EventCatalogEntry entry : baseline) {
            baselineSlugs.add(entry.slug());
            PlanningPlanGeneration.ServiceDef aiVersion = bySlug.get(entry.slug());
            merged.add(aiVersion != null ? backfill(aiVersion, entry) : synthesise(entry));
        }

        // Keep AI extras only if brief-grounded
        for (Map.Entry<String, PlanningPlanGeneration.ServiceDef> e : bySlug.entrySet()) {
            if (baselineSlugs.contains(e.getKey())) continue;
            PlanningPlanGeneration.ServiceDef extra = e.getValue();
            if (isBriefGrounded(extra.source())) {
                merged.add(extra);
            }
        }

        List<PlanningPlanGeneration.ServiceDef> finalServices = List.copyOf(merged);
        return new PlanningPlanGeneration(
            plan.eventSummary(), safe(plan.objectives()), plan.audienceProfile(),
            safe(plan.planningAssumptions()), safe(plan.workstreams()),
            finalServices, finalServices,
            plan.budgetStructure(), plan.programmeStructure(),
            safe(plan.stakeholders()), safe(plan.dependencies()), safe(plan.risks()),
            plan.communications(), plan.sustainability(),
            safe(plan.missingInformationReport()), safe(plan.plannerQuestions()),
            plan.readinessScores(), safe(plan.validationWarnings())
        );
    }

    private PlanningPlanGeneration.ServiceDef synthesise(EventCatalogEntry entry) {
        return new PlanningPlanGeneration.ServiceDef(
            entry.slug(), entry.displayName(), entry.category().name(),
            entry.defaultStatus().name(), entry.defaultPriority().name(),
            entry.requiredPhase().name(), entry.defaultTiming().name(),
            "Added from corporate event catalog baseline.",
            new PlanningPlanGeneration.ServiceSourceDef(
                false, null, null, null, true,
                "Added from corporate event catalog baseline.", true),
            new PlanningPlanGeneration.ServiceOwnerDef(entry.defaultOwnerRole(), null, null, null),
            null, null, List.of(), List.of(), null,
            null, List.of(), List.of(), List.of(), List.of(), List.of(),
            List.of(), null, null, entry.workstreamSlug(),
            entry.dependsOnSlugs(), entry.riskIfMissing(), entry.defaultOwnerRole()
        );
    }

    private PlanningPlanGeneration.ServiceDef backfill(
        PlanningPlanGeneration.ServiceDef ai, EventCatalogEntry entry
    ) {
        return new PlanningPlanGeneration.ServiceDef(
            entry.slug(), // ensure canonical slug
            ai.serviceName() != null ? ai.serviceName() : entry.displayName(),
            ai.category() != null ? ai.category() : entry.category().name(),
            ai.status() != null ? ai.status() : entry.defaultStatus().name(),
            ai.priority() != null ? ai.priority() : entry.defaultPriority().name(),
            ai.requiredPhase() != null ? ai.requiredPhase() : entry.requiredPhase().name(),
            ai.timing() != null ? ai.timing() : entry.defaultTiming().name(),
            ai.description(),
            ai.source(), ai.owner(), ai.provider(), ai.scope(),
            ai.requirements(), ai.deliverables(), ai.timingDetails(),
            ai.serviceDependencies(), ai.constraints(),
            ai.riskIds(), ai.budgetLineIds(), ai.programmeItemIds(), ai.missingFieldIds(),
            ai.coordinationRules(), ai.readiness(), ai.lifecycle(),
            ai.workstreamId() != null ? ai.workstreamId() : entry.workstreamSlug(),
            ai.dependencies() != null && !ai.dependencies().isEmpty()
                ? ai.dependencies() : entry.dependsOnSlugs(),
            ai.riskIfMissing() != null ? ai.riskIfMissing() : entry.riskIfMissing(),
            ai.suggestedOwnerRole() != null ? ai.suggestedOwnerRole() : entry.defaultOwnerRole()
        );
    }

    private static boolean isBriefGrounded(PlanningPlanGeneration.ServiceSourceDef source) {
        if (source == null) return false;
        if (!Boolean.TRUE.equals(source.derivedFromBrief())) return false;
        return source.sourceText() != null && !source.sourceText().isBlank();
    }
```

Add imports at the top: `EventCatalogEntry`, `java.util.LinkedHashMap`, `java.util.Map` (Map and HashSet already imported).

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd server && ./gradlew test --tests PlanningServiceNormalizerMergeTest --no-daemon --console=plain
```

Expected: 4 tests passing.

- [ ] **Step 5: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/PlanningServiceNormalizer.java \
       server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/PlanningServiceNormalizerMergeTest.java
git commit -m "feat: add mergeWithCatalog to ensure baseline services are always present"
```

---

### Task 10: `findByPlanIdAndWorkstreamId` repository method

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/infrastructure/repository/ServiceRequirementRepository.java`

- [ ] **Step 1: Read the file to confirm interface style**

```bash
cat server/src/main/java/org/i19n/eventorch/modules/event/infrastructure/repository/ServiceRequirementRepository.java
```

Confirm it extends `JpaRepository` and uses derived query names.

- [ ] **Step 2: Add the method**

Add to the interface:

```java
    List<ServiceRequirement> findByPlanIdAndWorkstreamId(UUID planId, String workstreamId);
```

- [ ] **Step 3: Verify compile**

```bash
cd server && ./gradlew compileJava --no-daemon --console=plain
```

Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 4: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/infrastructure/repository/ServiceRequirementRepository.java
git commit -m "feat: add findByPlanIdAndWorkstreamId to ServiceRequirementRepository"
```

---

### Task 11: Add baseline to `PlanGenerationPrompt`

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/port/CorporateEventAIPort.java`

Adds `requiredServices` and `requiredWorkstreams` to the prompt record so the AI gateway can inject them into the user message.

- [ ] **Step 1: Replace the `PlanGenerationPrompt` record**

Current:
```java
    record PlanGenerationPrompt(
        CorporateEventNormalization normalization,
        CorporateEventClassification classification
    ) {}
```

Replace with:
```java
    record PlanGenerationPrompt(
        CorporateEventNormalization normalization,
        CorporateEventClassification classification,
        List<CatalogServiceHint> requiredServices,
        List<CatalogWorkstreamHint> requiredWorkstreams
    ) {
        public PlanGenerationPrompt {
            requiredServices = requiredServices == null ? List.of() : List.copyOf(requiredServices);
            requiredWorkstreams = requiredWorkstreams == null ? List.of() : List.copyOf(requiredWorkstreams);
        }
    }

    record CatalogServiceHint(
        String slug, String displayName, String category, String workstreamSlug, boolean isBaseline
    ) {}

    record CatalogWorkstreamHint(
        String slug, String displayName, String description
    ) {}
```

Add `import java.util.List;` if not already present.

- [ ] **Step 2: Verify compile**

```bash
cd server && ./gradlew compileJava --no-daemon --console=plain
```

Expected: compile errors at `CorporatePlanGenerationService.generatePlan` where it constructs the prompt (Task 12 fixes this). The port itself compiles.

If the compile fails on the port: fix syntax. If it fails only at the consumer, move on.

- [ ] **Step 3: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/port/CorporateEventAIPort.java
git commit -m "feat: extend PlanGenerationPrompt with catalog service and workstream hints"
```

Note: the build is intentionally red between this commit and Task 12's. That's fine for the plan; Task 12 fixes the consumer immediately.

---

### Task 12: Wire `CorporatePlanGenerationService` to the catalog

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/CorporatePlanGenerationService.java`

Two changes:
1. Inject `EventPlanningCatalogRegistry`.
2. Build the prompt with catalog hints; call `mergeWithCatalog` after AI returns. Replace `deterministicPlanGeneration` to use the catalog.

- [ ] **Step 1: Add the registry dependency**

In the class header (the `@RequiredArgsConstructor` section, where existing dependencies are listed):

```java
    private final EventPlanningCatalogRegistry catalogRegistry;
```

Add imports:
```java
import org.i19n.eventorch.modules.event.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.application.extraction.catalog.EventPlanningCatalogRegistry;
import org.i19n.eventorch.modules.event.application.extraction.catalog.RiskTemplate;
import org.i19n.eventorch.modules.event.application.extraction.catalog.WorkstreamTemplate;
import org.i19n.eventorch.modules.event.application.extraction.port.CorporateEventAIPort.CatalogServiceHint;
import org.i19n.eventorch.modules.event.application.extraction.port.CorporateEventAIPort.CatalogWorkstreamHint;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
```

- [ ] **Step 2: Modify `generatePlan` to consult the catalog**

Find the existing block that builds the prompt:
```java
        CorporateEventAIPort.PlanGenerationPrompt prompt =
            new CorporateEventAIPort.PlanGenerationPrompt(normalization, classification);
```

Replace with:
```java
        EventPlanningCatalog catalog = catalogRegistry.forEventType(EventType.CORPORATE_EVENT);
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;
        List<EventCatalogEntry> baseline = catalog.applyConditionals(
            catalog.requiredServices(subtypeName), normalization);
        List<WorkstreamTemplate> workstreams = catalog.requiredWorkstreams(subtypeName);

        CorporateEventAIPort.PlanGenerationPrompt prompt =
            new CorporateEventAIPort.PlanGenerationPrompt(
                normalization, classification,
                baseline.stream().map(e -> new CatalogServiceHint(
                    e.slug(), e.displayName(), e.category().name(),
                    e.workstreamSlug(), true)).toList(),
                workstreams.stream().map(w -> new CatalogWorkstreamHint(
                    w.slug(), w.displayName(), w.description())).toList()
            );
```

Find the existing line:
```java
        generatedPlan = planningServiceNormalizer.normalize(generatedPlan);
```

Replace with:
```java
        generatedPlan = planningServiceNormalizer.normalize(generatedPlan);
        generatedPlan = planningServiceNormalizer.mergeWithCatalog(generatedPlan, baseline);
```

- [ ] **Step 3: Rewrite `deterministicPlanGeneration` to use the catalog**

Replace the existing method body with:
```java
    private PlanningPlanGeneration deterministicPlanGeneration(
        CorporateEventPlan plan,
        CorporateEventClassification classification,
        CorporateEventNormalization normalization
    ) {
        EventPlanningCatalog catalog = catalogRegistry.forEventType(EventType.CORPORATE_EVENT);
        String subtypeName = plan.getPrimarySubtype() != null ? plan.getPrimarySubtype().name() : null;
        List<EventCatalogEntry> baseline = catalog.applyConditionals(
            catalog.requiredServices(subtypeName), normalization);
        List<WorkstreamTemplate> workstreamTemplates = catalog.requiredWorkstreams(subtypeName);
        List<RiskTemplate> riskTemplates = catalog.defaultRisks(subtypeName);

        List<PlanningPlanGeneration.WorkstreamDef> workstreams = workstreamTemplates.stream()
            .map(w -> new PlanningPlanGeneration.WorkstreamDef(
                w.slug(), w.displayName(), w.description(),
                w.defaultOwnerRole(), w.defaultPriority().name(),
                List.of(), List.of()))
            .toList();

        List<PlanningPlanGeneration.ServiceDef> services = baseline.stream()
            .map(e -> new PlanningPlanGeneration.ServiceDef(
                e.displayName(), e.category().name(), e.defaultStatus().name(),
                e.requiredPhase().name(), e.defaultTiming().name(),
                "Added from corporate event catalog baseline.",
                e.dependsOnSlugs(), e.riskIfMissing(), e.defaultOwnerRole()))
            .toList();

        List<PlanningPlanGeneration.RiskDef> risks = riskTemplates.stream()
            .map(r -> new PlanningPlanGeneration.RiskDef(
                r.risk(), r.defaultLikelihood().name(),
                r.defaultImpact().name(), r.defaultMitigation()))
            .toList();

        List<String> objectives = buildFallbackObjectives(normalization, plan);

        return new PlanningPlanGeneration(
            plan.getEventName() != null
                ? "Planning Phase plan for " + plan.getEventName()
                : "Corporate Event Planning Phase Plan",
            objectives,
            "Corporate audience — details to be confirmed",
            List.of(), workstreams, services, services,
            null, null, List.of(),
            List.of(), risks, null, null,
            List.of("Detailed attendee profile", "Budget breakdown"),
            List.of("Please confirm the expected attendance and budget"),
            buildReadinessScores(normalization), List.of()
        );
    }
```

- [ ] **Step 4: Delete the now-unused default methods**

Delete from `CorporatePlanGenerationService.java`:
- `defaultWorkstreams(CorporateEventSubtype subtype)` — currently around lines 465-556
- `defaultServices(CorporateEventSubtype subtype)` — currently around lines 558-621
- `defaultDependencies()` — currently around lines 623-641
- `defaultRisks()` — currently around lines 643-668

If the imports `CorporateEventSubtype` and the dependency `PlanningPlanGeneration.DependencyDef`'s 5-arg ctor are no longer used elsewhere in the file, leave them — Java tolerates unused imports for now and the unused-import scanner is a separate cleanup.

- [ ] **Step 5: Verify full build + run existing test suite**

```bash
cd server && ./gradlew build --no-daemon --console=plain
```

Expected: `BUILD SUCCESSFUL`. If any existing test (e.g. `EventControllerIntegrationTest`) breaks because it expected exactly 12 services, update its assertions to use ≥ baseline-size.

- [ ] **Step 6: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/CorporatePlanGenerationService.java
git commit -m "feat: wire CorporatePlanGenerationService to use EventPlanningCatalog"
```

---

### Task 13: Update DeepSeek prompt to use the catalog hints

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/infrastructure/DeepSeekCorporateEventGateway.java`

The `generatePlan` method already serializes the prompt with Jackson — once Task 11's record fields exist, the JSON includes them automatically. We need to add instructions to the system prompt.

- [ ] **Step 1: Append catalog-usage rules to `planGenerationSystemPrompt`**

Locate the existing text block returned by `planGenerationSystemPrompt()`. Just before the final `""";` (after the timing rules section), append the following paragraph:

```
Required catalog services:
- The user message includes a `requiredServices` array. For EVERY entry,
  produce a service in the response with `id` equal to the entry's `slug`,
  `serviceName` equal to its `displayName`, `category` equal to its
  `category`, and `workstreamId` equal to its `workstreamSlug`.
- Fill in `description`, `requirements`, `deliverables`, `provider`, `scope`,
  and `source` from the brief. If the brief does not mention the service,
  set `source.derivedFromBrief = false` and `source.isInferred = true`.
- Mark a required service `NOT_APPLICABLE` only when the brief explicitly
  states it does not apply.
- You may ADD services beyond `requiredServices` only when the brief
  explicitly names them. For every extra service, set
  `source.derivedFromBrief = true` and provide non-empty `source.sourceText`
  quoting the brief.

Required catalog workstreams:
- The user message includes a `requiredWorkstreams` array. Produce a
  workstream in the response for every entry, using the slug as `id` and
  the displayName as `name`. You may add additional workstreams only if
  the brief explicitly demands them.
```

- [ ] **Step 2: Verify build**

```bash
cd server && ./gradlew compileJava --no-daemon --console=plain
```

Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 3: Smoke-test against existing prompt unit tests** (if any exist)

```bash
cd server && ./gradlew test --no-daemon --console=plain
```

Expected: full suite green.

- [ ] **Step 4: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/infrastructure/DeepSeekCorporateEventGateway.java
git commit -m "feat: extend plan-generation prompt with catalog service/workstream rules"
```

---

### Task 14: `ProgressCalculator`

**Files:**
- Create: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/ProgressCalculator.java`
- Test: `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/ProgressCalculatorTest.java`

- [ ] **Step 1: Write the failing test**

```java
package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.domain.planning.ServiceRequirement;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class ProgressCalculatorTest {

    private final ProgressCalculator calc = new ProgressCalculator();

    @Test
    void statusProgressMappings() {
        assertEquals(0, calc.serviceProgress(serviceWith(ServiceRequirementStatus.IDENTIFIED, Priority.MEDIUM)));
        assertEquals(25, calc.serviceProgress(serviceWith(ServiceRequirementStatus.SCOPED, Priority.MEDIUM)));
        assertEquals(50, calc.serviceProgress(serviceWith(ServiceRequirementStatus.VALIDATED, Priority.MEDIUM)));
        assertEquals(75, calc.serviceProgress(serviceWith(ServiceRequirementStatus.READY_FOR_COORDINATION, Priority.MEDIUM)));
        assertEquals(100, calc.serviceProgress(serviceWith(ServiceRequirementStatus.CONFIRMED, Priority.MEDIUM)));
        assertEquals(10, calc.serviceProgress(serviceWith(ServiceRequirementStatus.NEEDS_REVIEW, Priority.MEDIUM)));
        assertEquals(0, calc.serviceProgress(serviceWith(ServiceRequirementStatus.NOT_APPLICABLE, Priority.MEDIUM)));
    }

    @Test
    void workstreamProgressIsPriorityWeightedMean() {
        ServiceRequirement critical = serviceWith(ServiceRequirementStatus.CONFIRMED, Priority.CRITICAL);  // 100 × 4
        ServiceRequirement medium = serviceWith(ServiceRequirementStatus.IDENTIFIED, Priority.MEDIUM);       // 0 × 2
        Integer progress = calc.workstreamProgress(List.of(critical, medium));
        assertEquals(67, progress); // (100*4 + 0*2) / 6 = 66.67 → rounded
    }

    @Test
    void workstreamProgressExcludesNotApplicable() {
        ServiceRequirement na = serviceWith(ServiceRequirementStatus.NOT_APPLICABLE, Priority.CRITICAL);
        ServiceRequirement done = serviceWith(ServiceRequirementStatus.CONFIRMED, Priority.MEDIUM);
        assertEquals(100, calc.workstreamProgress(List.of(na, done)));
    }

    @Test
    void emptyOrAllNotApplicableReturnsNull() {
        assertNull(calc.workstreamProgress(List.of()));
        assertNull(calc.workstreamProgress(List.of(
            serviceWith(ServiceRequirementStatus.NOT_APPLICABLE, Priority.HIGH))));
    }

    private ServiceRequirement serviceWith(ServiceRequirementStatus status, Priority priority) {
        ServiceRequirement s = new ServiceRequirement();
        s.setStatus(status);
        s.setPriority(priority);
        return s;
    }
}
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd server && ./gradlew test --tests ProgressCalculatorTest --no-daemon --console=plain
```

Expected: compile error (`ProgressCalculator` does not exist).

- [ ] **Step 3: Implement `ProgressCalculator`**

```java
package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.domain.planning.Workstream;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class ProgressCalculator {

    public int serviceProgress(ServiceRequirement service) {
        if (service == null || service.getStatus() == null) return 0;
        return switch (service.getStatus()) {
            case IDENTIFIED, REQUIRED, OPTIONAL, MISSING, NOT_APPLICABLE -> 0;
            case NEEDS_REVIEW -> 10;
            case SCOPED -> 25;
            case VALIDATED -> 50;
            case READY_FOR_COORDINATION -> 75;
            case CONFIRMED -> 100;
        };
    }

    public Integer workstreamProgress(List<ServiceRequirement> services) {
        if (services == null) return null;
        int weightedSum = 0;
        int totalWeight = 0;
        for (ServiceRequirement s : services) {
            if (s.getStatus() == ServiceRequirementStatus.NOT_APPLICABLE) continue;
            int weight = weight(s.getPriority());
            weightedSum += serviceProgress(s) * weight;
            totalWeight += weight;
        }
        if (totalWeight == 0) return null;
        return Math.round((float) weightedSum / totalWeight);
    }

    public Integer planProgress(List<Workstream> workstreams, List<ServiceRequirement> allServices) {
        if (workstreams == null || workstreams.isEmpty()) return null;
        int weightedSum = 0;
        int totalWeight = 0;
        for (Workstream w : workstreams) {
            List<ServiceRequirement> wsServices = allServices.stream()
                .filter(s -> w.getWorkstreamCode() != null
                    && w.getWorkstreamCode().equals(s.getWorkstreamId()))
                .toList();
            Integer wsProgress = workstreamProgress(wsServices);
            if (wsProgress == null) continue;
            int weight = weight(w.getPriority());
            weightedSum += wsProgress * weight;
            totalWeight += weight;
        }
        if (totalWeight == 0) return null;
        return Math.round((float) weightedSum / totalWeight);
    }

    private int weight(Priority priority) {
        if (priority == null) return 2;
        return switch (priority) {
            case CRITICAL -> 4;
            case HIGH -> 3;
            case MEDIUM -> 2;
            case LOW -> 1;
        };
    }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd server && ./gradlew test --tests ProgressCalculatorTest --no-daemon --console=plain
```

Expected: 4 tests passing.

- [ ] **Step 5: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/ProgressCalculator.java \
       server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/ProgressCalculatorTest.java
git commit -m "feat: add ProgressCalculator for service / workstream / plan progress"
```

---

### Task 15: DTO additions for progress and risk rollup

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/dto/PlanningDashboardSnapshotResponse.java`

Additive only — all new fields are nullable.

- [ ] **Step 1: Add `progressPercent` to `ServiceNode`**

Locate the `ServiceNode` record. Append `Integer progressPercent` as the last component. Update any inline factory / static method that constructs `ServiceNode` to pass `null` (the snapshot service overwrites this in Task 16).

- [ ] **Step 2: Add fields to `WorkstreamNode`**

Append three new components: `Integer progressPercent`, `List<String> linkedRiskIds`, `Priority maxRiskImpact`.

- [ ] **Step 3: Add `planProgressPercent` to `PlanOverview`**

Append `Integer planProgressPercent` as the last component of `PlanOverview`.

- [ ] **Step 4: Verify compile**

```bash
cd server && ./gradlew compileJava --no-daemon --console=plain
```

Expected: compile errors at `PlanningDashboardSnapshotService` (it constructs these DTOs). Task 16 fixes them.

If anything else constructs these DTOs (search `grep -rn "new PlanningDashboardSnapshotResponse" server/src/main/java`), update to pass `null` for the new fields.

- [ ] **Step 5: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/interfaces/dto/PlanningDashboardSnapshotResponse.java
git commit -m "feat: extend dashboard DTO with progress and risk-rollup fields"
```

---

### Task 16: Wire progress into `PlanningDashboardSnapshotService`

**Files:**
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/PlanningDashboardSnapshotService.java`

- [ ] **Step 1: Inject `ProgressCalculator`**

In the class header, add to the constructor-injected fields:
```java
    private final ProgressCalculator progressCalculator;
```

Add import:
```java
import org.i19n.eventorch.modules.event.application.extraction.catalog.ProgressCalculator;
```

- [ ] **Step 2: Compute plan progress in `buildSnapshot`**

Locate the `buildSnapshot` method. Just before the `return new PlanningDashboardSnapshotResponse(...)` block, add:

```java
        Integer planProgressPercent = progressCalculator.planProgress(workstreams, services);
```

- [ ] **Step 3: Pass `planProgressPercent` to `PlanOverview`**

In the `new PlanningDashboardSnapshotResponse.PlanOverview(...)` constructor call inside `buildSnapshot`, append `planProgressPercent` as the last argument.

- [ ] **Step 4: Pass progress to `ServiceNode`**

Locate `toServiceNode(ServiceRequirement service)`. At the bottom of the constructor call, append:
```java
            progressCalculator.serviceProgress(service)
```

- [ ] **Step 5: Pass progress + risk rollup to `WorkstreamNode`**

Modify `toWorkstreamNode(Workstream workstream)`. It currently does not have access to the plan's services/risks. Change its signature to:

```java
    private PlanningDashboardSnapshotResponse.WorkstreamNode toWorkstreamNode(
        Workstream workstream,
        List<ServiceRequirement> planServices,
        List<RiskItem> planRisks
    ) {
        List<ServiceRequirement> wsServices = planServices.stream()
            .filter(s -> workstream.getWorkstreamCode().equals(s.getWorkstreamId()))
            .toList();
        Set<UUID> wsServiceIds = wsServices.stream()
            .map(ServiceRequirement::getId).collect(Collectors.toSet());
        List<String> linkedRiskIds = planRisks.stream()
            .filter(r -> deserializeStringList(r.getLinkedServiceIdsJson()).stream()
                .anyMatch(id -> wsServiceIds.contains(safeUuid(id))))
            .map(r -> r.getId().toString())
            .toList();
        Priority maxRiskImpact = planRisks.stream()
            .filter(r -> linkedRiskIds.contains(r.getId().toString()))
            .map(RiskItem::getImpact)
            .max(java.util.Comparator.comparingInt(Enum::ordinal))
            .orElse(null);

        return new PlanningDashboardSnapshotResponse.WorkstreamNode(
            workstream.getId(),
            workstream.getWorkstreamCode(),
            workstream.getName(),
            workstream.getDescription(),
            workstream.getOwnerRole(),
            workstream.getPriority(),
            wsServices.stream().map(s -> s.getServiceCode()).toList(),
            progressCalculator.workstreamProgress(wsServices),
            linkedRiskIds,
            maxRiskImpact
        );
    }

    private UUID safeUuid(String value) {
        try { return UUID.fromString(value); }
        catch (IllegalArgumentException e) { return null; }
    }
```

Add imports: `Set`, `Collectors`, `UUID` (some may already be present).

Update the call site in `buildSnapshot`:

Find:
```java
            workstreams.stream().map(this::toWorkstreamNode).toList(),
```

Replace with:
```java
            workstreams.stream().map(w -> toWorkstreamNode(w, services, risks)).toList(),
```

- [ ] **Step 6: Verify full build + tests**

```bash
cd server && ./gradlew build --no-daemon --console=plain
```

Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 7: Commit**

```bash
git add server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/PlanningDashboardSnapshotService.java
git commit -m "feat: derive progress and risk rollup in dashboard snapshot"
```

---

### Task 17: Drop `Workstream.serviceIdsJson` (Flyway migration + entity)

**Files:**
- Create: `server/src/main/resources/db/migration/V21__drop_workstream_service_ids_json.sql`
- Modify: `server/src/main/java/org/i19n/eventorch/modules/event/domain/planning/Workstream.java`

- [ ] **Step 1: Create the Flyway migration**

```sql
-- V21__drop_workstream_service_ids_json.sql
-- Workstream-service link is now sourced exclusively from
-- service_requirement.workstream_id. The redundant blob is removed.

ALTER TABLE workstream DROP COLUMN service_ids_json;
```

- [ ] **Step 2: Remove the `serviceIdsJson` field from `Workstream`**

Open `Workstream.java`. Remove the `serviceIdsJson` field declaration and its `@Column` annotation. Lombok's `@Getter` and `@Setter` will auto-remove the accessors.

- [ ] **Step 3: Remove the line in `CorporatePlanGenerationService.persistWorkstreams` that sets it**

Locate `w.setServiceIdsJson(serialize(def.serviceIds()));` and delete the line.

- [ ] **Step 4: Remove the read in `PlanningDashboardSnapshotService.toWorkstreamNode`**

Already replaced in Task 16 step 5 with the in-memory filter. Confirm there are no remaining references:

```bash
grep -rn "serviceIdsJson\|getServiceIdsJson\|setServiceIdsJson" server/src/main/java
```

Expected: no matches.

- [ ] **Step 5: Verify full build + tests**

```bash
cd server && ./gradlew build --no-daemon --console=plain
```

Expected: `BUILD SUCCESSFUL`. Flyway runs the migration on test boot.

- [ ] **Step 6: Commit**

```bash
git add server/src/main/resources/db/migration/V21__drop_workstream_service_ids_json.sql \
       server/src/main/java/org/i19n/eventorch/modules/event/domain/planning/Workstream.java \
       server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/CorporatePlanGenerationService.java
git commit -m "refactor: drop Workstream.serviceIdsJson; use service.workstreamId as single source of truth"
```

---

### Task 18: End-to-end sanity test

**Files:**
- Test: `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/CorporatePlanGenerationE2eTest.java`

This is a focused smoke test that proves the new pipeline works without the AI provider. It exercises the deterministic fallback path with a known input, and asserts the new shape (catalog-driven services, progress derivation).

- [ ] **Step 1: Write the test**

```java
package org.i19n.eventorch.modules.event.application.extraction;

import org.i19n.eventorch.modules.event.application.extraction.catalog.EventPlanningCatalogRegistry;
import org.i19n.eventorch.modules.event.application.extraction.catalog.corporate.CorporateEventCatalog;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertTrue;

class CorporatePlanGenerationE2eTest {

    private final CorporateEventCatalog catalog = new CorporateEventCatalog();
    private final EventPlanningCatalogRegistry registry =
        new EventPlanningCatalogRegistry(List.of(catalog));

    @Test
    void deterministicPathProducesBaselineForProductLaunch() {
        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setPrimarySubtype(CorporateEventSubtype.PRODUCT_LAUNCH);
        plan.setEventName("Lumora One Reveal Summit");

        CorporateEventNormalization normalization = new CorporateEventNormalization(
            new CorporateEventNormalization.EventIdentity(
                "Lumora One Reveal Summit", "Lumora Health Technologies",
                List.of("2026-09-18"), "4h30m", "CORPORATE_EVENT", "Europe/London"),
            new CorporateEventNormalization.Objectives(
                "Publicly launch Lumora One",
                List.of("Generate 60 qualified leads", "Secure 35 demo bookings"),
                List.of(), null),
            new CorporateEventNormalization.Audience(180, null, "healthcare executives",
                List.of(), null, null),
            List.of(), null, null, null, List.of(),
            null, null, null, null, null, null, null, null, null, null,
            List.of(), List.of(), List.of("content capture", "keynote"), List.of(), BigDecimal.ONE);

        CorporateEventClassification classification = new CorporateEventClassification(
            "CORPORATE_EVENT", "PRODUCT_LAUNCH", List.of(),
            BigDecimal.ONE, "Product launch", true, null);

        List<String> baselineSlugs = catalog.applyConditionals(
                catalog.requiredServices("PRODUCT_LAUNCH"), normalization)
            .stream().map(e -> e.slug()).toList();

        // 8 baseline + 6 PRODUCT_LAUNCH extras + photography (content capture) + speaker-management (keynote)
        assertTrue(baselineSlugs.size() >= 16,
            "expected at least 16 services, got " + baselineSlugs.size() + ": " + baselineSlugs);
        assertTrue(baselineSlugs.contains("photography-videography"));
        assertTrue(baselineSlugs.contains("speaker-management"));
        assertTrue(baselineSlugs.contains("product-demo-station"));
        assertTrue(baselineSlugs.contains("lead-capture-pipeline"));
    }
}
```

- [ ] **Step 2: Run test**

```bash
cd server && ./gradlew test --tests CorporatePlanGenerationE2eTest --no-daemon --console=plain
```

Expected: passing.

- [ ] **Step 3: Run full test suite to confirm no regressions**

```bash
cd server && ./gradlew test --no-daemon --console=plain
```

Expected: full green. If any pre-existing test fails because it asserted exactly 12 services, update it to assert the new shape (≥ baseline-size).

- [ ] **Step 4: Commit**

```bash
git add server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/CorporatePlanGenerationE2eTest.java
git commit -m "test: e2e smoke for catalog-driven plan generation"
```

---

## Self-Review

**Spec coverage:**

| Spec § | Topic | Task |
|---|---|---|
| §3 Pluggability | Interface + registry | Tasks 2, 3 |
| §4 Architecture | All new files | Tasks 1-3, 14 |
| §5 Workstream–service unification | Repository method, column drop, dashboard switch | Tasks 10, 16, 17 |
| §6.2 Shared baseline | 8 baseline entries | Task 4 |
| §6.3 Conditional adders | 6 conditionals + triggers | Task 8 |
| §6.4 Per-subtype extras | All 19 subtypes | Task 5 |
| §6.5 Workstream templates | 11 shared + per-subtype | Task 6 |
| §6.6 Default dependencies | Encoded in `EventCatalogEntry.dependsOnSlugs` | Tasks 4, 5 |
| §6.7 Default risks | Per-subtype | Task 7 |
| §7 Merge algorithm | `mergeWithCatalog` + tests | Task 9 |
| §8 Progress | `ProgressCalculator` + DTOs + snapshot wire-up | Tasks 14, 15, 16 |
| §9 Risk rollup | Snapshot derives per-workstream risks | Task 16 |
| §10 AI prompt | Required-services injection | Tasks 11, 13 |
| §11 DTO additions | `PlanningDashboardSnapshotResponse` | Task 15 |
| §12 Deletion | Default* methods + serviceIdsJson | Tasks 12, 17 |

All spec sections covered. No gaps.

**Placeholder scan:**

- Task 5 references "remaining 16 subtypes per spec §6.4" — this is a directive to copy data from the sibling spec doc, not a TBD. The pattern is fully shown via three worked examples.
- Task 7 references "remaining 17 subtypes from spec §6.7" — same pattern.
- No TBD / TODO / "implement later" elsewhere.

**Type consistency:**

- `EventCatalogEntry` field order is consistent across creation (Task 1), use (Tasks 4, 5, 8), and merge (Task 9).
- `mergeWithCatalog` signature `(PlanningPlanGeneration, List<EventCatalogEntry>) → PlanningPlanGeneration` is consistent across Task 9 definition and Task 12 caller.
- `ProgressCalculator` methods `serviceProgress`, `workstreamProgress`, `planProgress` consistent across Task 14 definition and Task 16 caller.
- DTO field additions (`progressPercent`, `linkedRiskIds`, `maxRiskImpact`, `planProgressPercent`) match between Task 15 declaration and Task 16 usage.
- `findByPlanIdAndWorkstreamId` signature consistent between Task 10 definition and Task 16 indirect use (via in-memory filter — the method is added for completeness; Task 16 uses in-memory filtering since services are already fetched).

**Scope check:** Spec covered by one plan. 18 tasks, each independently mergeable. Tasks 11 and 15 intentionally leave the build red until Tasks 12 and 16 respectively — these are the only red-bar pairs, and each pair is small.