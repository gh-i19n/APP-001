package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalogRegistry;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.corporate.CorporateEventCatalog;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.planning.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CorporatePlanGenerationE2eTest {

    private final CorporateEventCatalog catalog = new CorporateEventCatalog();
    private final EventPlanningCatalogRegistry registry =
        new EventPlanningCatalogRegistry(List.of(catalog));
    private final PlanningServiceNormalizer normalizer = new PlanningServiceNormalizer();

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

        List<String> baselineSlugs = EventPlanningCatalog.toEntries(
                catalog.resolvedWorkstreams("PRODUCT_LAUNCH", normalization))
            .stream().map(e -> e.slug()).toList();

        // 14 baseline + 6 PRODUCT_LAUNCH extras + photography (content capture) + speaker-management (keynote)
        assertTrue(baselineSlugs.size() >= 22,
            "expected at least 22 services, got " + baselineSlugs.size() + ": " + baselineSlugs);
        assertTrue(baselineSlugs.contains("photography-videography"));
        assertTrue(baselineSlugs.contains("speaker-management"));
        assertTrue(baselineSlugs.contains("product-demo-station"));
        assertTrue(baselineSlugs.contains("lead-capture-pipeline"));
    }

    @Test
    void everyDeterministicServiceLinksToAWorkstream() {
        CorporateEventNormalization normalization = new CorporateEventNormalization(
            new CorporateEventNormalization.EventIdentity(
                "Acme Annual Conference", "Acme Corp",
                List.of("2026-10-10"), "1d", "CORPORATE_EVENT", "Europe/London"),
            new CorporateEventNormalization.Objectives(
                "Align the company", List.of(), List.of(), null),
            new CorporateEventNormalization.Audience(250, null, "employees",
                List.of(), null, null),
            List.of(), null, null, null, List.of(),
            null, null, null, null, null, null, null, null, null, null,
            List.of(), List.of(), List.of("keynote", "content capture"), List.of(), BigDecimal.ONE);

        String subtype = "CORPORATE_CONFERENCE";
        var catalogWorkstreams = catalog.resolvedWorkstreams(subtype, normalization);
        List<EventCatalogEntry> baseline = EventPlanningCatalog.toEntries(catalogWorkstreams);

        // Mirror deterministicPlanGeneration: workstreams + services straight from the catalog.
        List<PlanningPlanGeneration.WorkstreamDef> workstreams =
            catalogWorkstreams.stream()
                .map(w -> new PlanningPlanGeneration.WorkstreamDef(
                    w.slug(), w.displayName(), w.description(), w.defaultOwnerRole(),
                    w.defaultPriority().name(), List.of(), List.of()))
                .toList();
        List<PlanningPlanGeneration.ServiceDef> services = baseline.stream()
            .map(e -> new PlanningPlanGeneration.ServiceDef(
                e.displayName(), e.category().name(), e.defaultStatus().name(),
                e.requiredPhase().name(), e.defaultTiming().name(),
                "Added from corporate event catalog baseline.",
                e.dependsOnSlugs(), e.riskIfMissing(), e.defaultOwnerRole()))
            .toList();

        PlanningPlanGeneration plan = new PlanningPlanGeneration(
            "summary", List.of(), "audience", List.of(), workstreams, services, services,
            null, null, List.of(), List.of(), List.of(), null, null,
            List.of(), List.of(), null, List.of());

        // Mirror the production pipeline: merge catalog first, then a single normalize pass.
        plan = normalizer.mergeWithCatalog(plan, baseline);
        plan = normalizer.normalize(plan);

        Set<String> workstreamCodes = plan.workstreams().stream()
            .map(PlanningPlanGeneration.WorkstreamDef::id)
            .collect(Collectors.toSet());

        assertFalse(plan.effectiveServices().isEmpty(), "expected services to be generated");
        for (PlanningPlanGeneration.ServiceDef s : plan.effectiveServices()) {
            assertNotNull(s.workstreamId(), s.serviceName() + " has null workstreamId");
            assertTrue(workstreamCodes.contains(s.workstreamId()),
                s.serviceName() + " workstreamId '" + s.workstreamId()
                    + "' does not match any workstream code " + workstreamCodes);
        }
    }
}
