package org.i19n.eventorch.modules.event.intake.infrastructure;

import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.ObjectivePriorityDraft;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.BriefAnalysisPipeline;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Component
@ConditionalOnProperty(
    name = "eventorch.plan-agent.ai.provider",
    havingValue = "deterministic",
    matchIfMissing = true
)
public class NoopCorporateEventGateway implements CorporateEventAIPort, BriefAnalysisPipeline {

    /**
     * The same classifier the real providers are backstopped with.
     *
     * These keyword rules used to live privately in this class. Keeping a copy
     * here while the live path used something else is how two implementations
     * drift, so both now read from one place.
     */
    private final org.i19n.eventorch.modules.event.planning.application.extraction.CostCategoryClassifier
        costCategoryClassifier;

    public NoopCorporateEventGateway(
        org.i19n.eventorch.modules.event.planning.application.extraction.CostCategoryClassifier
            costCategoryClassifier) {
        this.costCategoryClassifier = costCategoryClassifier;
    }

    @Override
    public String providerName() {
        return "deterministic";
    }

    @Override
    public boolean available() {
        return false;
    }

    @Override
    public BriefExtractionResult extract(ExtractionPrompt prompt) {
        return BriefExtractionResult.empty();
    }

    @Override
    public CorporateEventClassification classify(ClassificationPrompt prompt) {
        return CorporateEventClassification.empty();
    }

    @Override
    public CorporateEventNormalization normalize(NormalizationPrompt prompt) {
        return CorporateEventNormalization.empty();
    }

    @Override
    public BigIdea generateBigIdea(BigIdeaPrompt prompt) {
        return null;
    }

    @Override
    public BigIdea regenerateBigIdeaSection(BigIdeaSectionPrompt prompt) {
        return null;
    }

    @Override
    public ObjectivePriorityDraft generateObjectivePriorities(ObjectivePrioritiesPrompt prompt) {
        return null;
    }

    /**
     * Deterministic bottom-up estimate for the {@code deterministic} profile:
     * one line per scope inclusion and deliverable, each scaled by attendance
     * and a coarse location multiplier so the feature is usable without a
     * configured AI provider. The authoritative estimate-vs-given comparison is
     * still computed downstream by {@code BudgetEstimateAnalyzer}.
     */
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
        // offers for this event type. Cruder than a model reading the brief —
        // it cannot tell that a virtual event needs no venue — but it speaks the
        // same vocabulary, so the offline path produces a structurally valid
        // plan rather than a differently-shaped one. Without this, every line
        // the default provider emits would fail the catalog backstop and land
        // as uncatalogued scope.
        List<BudgetEstimateDraft.EstimateLine> lines = new ArrayList<>();
        List<CatalogServiceOption> options =
            prompt.catalogServices() != null ? prompt.catalogServices() : List.of();
        for (CatalogServiceOption option : options) {
            lines.add(catalogLine(option, attendanceFactor, locationMultiplier, durationMultiplier));
        }
        if (lines.isEmpty()) {
            return BudgetEstimateDraft.empty();
        }

        List<String> factors = new ArrayList<>();
        factors.add("Attendance: " + attendance);
        if (prompt.venueCity() != null || prompt.venueCountry() != null) {
            factors.add("Location: " + join(prompt.venueCity(), prompt.venueCountry()));
        }
        if (prompt.multiDay()) {
            factors.add("Multi-day programme");
        }

        return new BudgetEstimateDraft(
            lines,
            List.of("Deterministic baseline estimate — replace with a configured AI provider for a grounded figure."),
            factors,
            "LOW",
            currency,
            List.of()
        );
    }

    /**
     * Prices one catalog service. The label and capability come from the
     * catalog entry rather than being guessed from free text, so an offline
     * estimate carries the same identity a live one does.
     */
    private BudgetEstimateDraft.EstimateLine catalogLine(
            CatalogServiceOption option,
            double attendanceFactor,
            double locationMultiplier,
            double durationMultiplier) {
        EventCapability capability = capabilityFor(option.displayName());
        long base = baseCostFor(capability);
        long amount = Math.round(base * attendanceFactor * locationMultiplier * durationMultiplier);
        return new BudgetEstimateDraft.EstimateLine(
            option.displayName(),
            null,
            capability,
            BigDecimal.valueOf(amount),
            "Deterministic baseline for " + capability.name().toLowerCase().replace('_', ' ')
                + " scaled by attendance, location, and duration.",
            "LOW",
            option.slug(),
            "scope.inclusions"
        );
    }

    private double locationMultiplier(String city, String country) {
        String location = join(city, country).toUpperCase();
        if (location.contains("LONDON") || location.contains("NEW YORK")
            || location.contains("SINGAPORE") || location.contains("DUBAI")
            || location.contains("GENEVA") || location.contains("ZURICH")) {
            return 1.3;
        }
        return 1.0;
    }

    private long baseCostFor(EventCapability capability) {
        return switch (capability) {
            case VENUE_AND_PRODUCTION -> 8000;
            case HOSPITALITY_AND_TRAVEL -> 6000;
            case PROGRAMME_AND_EXPERIENCE -> 5000;
            case MARKETING_AND_COMMS -> 4000;
            case GUEST_MANAGEMENT -> 3000;
            case COMMERCIAL_AND_PROCUREMENT, RISK_AND_COMPLIANCE, TEAM_AND_DELIVERY -> 2500;
            case EVENT_DEFINITION -> 2000;
        };
    }

    /** Delegates to the canonical classifier rather than keeping a rival copy. */
    private EventCapability capabilityFor(String label) {
        return costCategoryClassifier.classify(label);
    }

    private boolean contains(String text, String... needles) {
        for (String needle : needles) {
            if (text.contains(needle)) {
                return true;
            }
        }
        return false;
    }

    private String join(String a, String b) {
        if (a != null && b != null) {
            return a + ", " + b;
        }
        return a != null ? a : (b != null ? b : "");
    }

    @Override
    public BriefAnalysisResult analyze(BriefAnalysisRequest request) {
        return new BriefAnalysisResult(
            CorporateEventClassification.empty(),
            CorporateEventNormalization.empty(),
            java.util.List.of(),
            java.util.List.of()
        );
    }
}
