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
