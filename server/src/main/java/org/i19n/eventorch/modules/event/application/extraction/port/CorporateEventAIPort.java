package org.i19n.eventorch.modules.event.application.extraction.port;

import org.i19n.eventorch.modules.event.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.application.extraction.model.MissingFieldDetection;
import org.i19n.eventorch.modules.event.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.application.extraction.model.BriefExtractionResult;

import java.util.List;

public interface CorporateEventAIPort {

    String providerName();

    boolean available();

    BriefExtractionResult extract(ExtractionPrompt prompt);

    CorporateEventClassification classify(ClassificationPrompt prompt);

    CorporateEventNormalization normalize(NormalizationPrompt prompt);

    MissingFieldDetection detectMissingFields(MissingFieldPrompt prompt);

    PlanningPlanGeneration generatePlan(PlanGenerationPrompt prompt);

    record ExtractionPrompt(String rawBrief, String sourceType) {}

    record ClassificationPrompt(
        String rawBrief,
        BriefExtractionResult extraction
    ) {}

    record NormalizationPrompt(
        String rawBrief,
        BriefExtractionResult extraction,
        CorporateEventClassification classification
    ) {}

    record MissingFieldPrompt(
        CorporateEventNormalization normalization
    ) {}

    record PlanGenerationPrompt(
        CorporateEventNormalization normalization,
        CorporateEventClassification classification,
        List<EventCatalogEntry> baselineServices,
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
}
