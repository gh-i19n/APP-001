package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.risk.RiskAssessment;

import java.util.List;
import java.util.UUID;

public record RiskResponse(
    UUID id,
    String category,
    String description,
    String severity,
    List<UUID> relatedServiceIds,
    String suggestedAction
) {
    public static RiskResponse from(RiskAssessment assessment) {
        return new RiskResponse(
            assessment.getId(),
            assessment.getType(),
            assessment.getMessage(),
            assessment.getSeverity(),
            assessment.getAffectedServiceIds(),
            assessment.getRecommendation()
        );
    }
}
