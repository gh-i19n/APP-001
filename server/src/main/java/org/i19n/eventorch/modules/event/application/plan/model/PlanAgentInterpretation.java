package org.i19n.eventorch.modules.event.application.plan.model;

import org.i19n.eventorch.modules.event.application.plan.enums.PlanAgentIntent;

import java.util.List;

public record PlanAgentInterpretation(
    PlanAgentIntent intent,
    PlanAgentExtractedFields extractedFields,
    PlanAgentFieldConfidence confidence,
    List<String> ambiguities,
    String suggestedNextAction
) {
    public static PlanAgentInterpretation empty() {
        return new PlanAgentInterpretation(
            PlanAgentIntent.UNKNOWN,
            PlanAgentExtractedFields.empty(),
            PlanAgentFieldConfidence.empty(),
            List.of(),
            null
        );
    }

    public PlanAgentInterpretation withDefaults() {
        return new PlanAgentInterpretation(
            intent == null ? PlanAgentIntent.UNKNOWN : intent,
            extractedFields == null ? PlanAgentExtractedFields.empty() : extractedFields.withDefaults(),
            confidence == null ? PlanAgentFieldConfidence.empty() : confidence,
            ambiguities == null ? List.of() : List.copyOf(ambiguities),
            blankToNull(suggestedNextAction)
        );
    }

    private String blankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
