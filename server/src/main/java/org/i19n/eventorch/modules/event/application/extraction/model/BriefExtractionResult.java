package org.i19n.eventorch.modules.event.application.extraction.model;

import java.math.BigDecimal;
import java.util.List;

public record BriefExtractionResult(
    String eventName,
    String hostOrganisation,
    String description,
    List<ExtractedField> fields,
    BigDecimal overallConfidence,
    List<String> rawFindings
) {

    public static BriefExtractionResult empty() {
        return new BriefExtractionResult(null, null, null, List.of(), null, List.of());
    }

    public boolean isEmpty() {
        return fields.isEmpty() && rawFindings.isEmpty();
    }

    public record ExtractedField(
        String fieldPath,
        String value,
        BigDecimal confidence,
        String sourceSection,
        String sourceText,
        boolean isInferred,
        boolean needsHumanReview,
        String phaseRequirement,
        String question
    ) {}
}
