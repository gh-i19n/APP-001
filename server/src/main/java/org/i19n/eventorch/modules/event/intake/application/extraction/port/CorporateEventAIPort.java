package org.i19n.eventorch.modules.event.intake.application.extraction.port;

import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.ObjectivePriorityDraft;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.BriefExtractionResult;

import java.util.List;

public interface CorporateEventAIPort {

    String providerName();

    boolean available();

    BriefExtractionResult extract(ExtractionPrompt prompt);

    CorporateEventClassification classify(ClassificationPrompt prompt);

    CorporateEventNormalization normalize(NormalizationPrompt prompt);

    BigIdea generateBigIdea(BigIdeaPrompt prompt);

    BigIdea regenerateBigIdeaSection(BigIdeaSectionPrompt prompt);

    ObjectivePriorityDraft generateObjectivePriorities(ObjectivePrioritiesPrompt prompt);

    BudgetEstimateDraft estimateBudget(BudgetEstimatePrompt prompt);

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

    record BigIdeaPrompt(
        String eventName,
        String hostOrganisation,
        String eventSubtype,
        String primaryObjective,
        List<String> secondaryObjectives,
        String successCriteria,
        String audienceProfile,
        Integer expectedAttendance,
        String demographics,
        String venueName,
        String venueCity,
        String venueCountry,
        Double budgetTotal,
        String budgetCurrency,
        String budgetNotes,
        String programmeFormat,
        String agendaSummary,
        List<String> sessions
    ) {}

    record BigIdeaSectionPrompt(
        String sectionKey,
        BigIdeaPrompt context,
        String currentBigIdeaJson,
        String plannerInstructions
    ) {}

    record ObjectivePrioritiesPrompt(
        String primaryObjective,
        List<String> secondaryObjectives,
        List<String> kpis,
        String successCriteria
    ) {}

    /**
     * Everything the budget estimator needs, drawn from the confirmed
     * Understanding of the Brief. The estimate is grounded on these factors —
     * chiefly location ({@code venueCity}/{@code venueCountry}) and attendance
     * ({@code expectedAttendance}) — measured against {@code givenBudgetTotal}.
     */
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
        List<String> sessions
    ) {}
}
