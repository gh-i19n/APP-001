package org.i19n.eventorch.modules.event.application.extraction.port;

import org.i19n.eventorch.modules.event.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.application.extraction.model.MissingFieldDetection;
import org.i19n.eventorch.modules.event.application.extraction.model.BriefExtractionResult;

import java.util.List;

public interface CorporateEventAIPort {

    String providerName();

    boolean available();

    BriefExtractionResult extract(ExtractionPrompt prompt);

    CorporateEventClassification classify(ClassificationPrompt prompt);

    CorporateEventNormalization normalize(NormalizationPrompt prompt);

    MissingFieldDetection detectMissingFields(MissingFieldPrompt prompt);

    BigIdea generateBigIdea(BigIdeaPrompt prompt);

    BigIdea regenerateBigIdeaSection(BigIdeaSectionPrompt prompt);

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
}
