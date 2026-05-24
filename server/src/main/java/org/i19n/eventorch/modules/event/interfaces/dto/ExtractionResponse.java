package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;

import java.math.BigDecimal;
import java.util.List;

public record ExtractionResponse(
    EventPlanStatus status,
    BigDecimal overallConfidence,
    List<ExtractedFieldDto> fields
) {

    public record ExtractedFieldDto(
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
