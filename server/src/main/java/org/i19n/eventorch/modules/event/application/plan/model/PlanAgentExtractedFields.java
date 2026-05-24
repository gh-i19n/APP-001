package org.i19n.eventorch.modules.event.application.plan.model;

import org.i19n.eventorch.modules.event.application.plan.enums.PlanComplexity;
import org.i19n.eventorch.modules.event.domain.enums.EventType;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record PlanAgentExtractedFields(
    String eventName,
    EventType eventType,
    String location,
    Integer attendeeCount,
    BigDecimal planningBudget,
    LocalDate eventDate,
    PlanComplexity complexity,
    List<String> customServices
) {
    public static PlanAgentExtractedFields empty() {
        return new PlanAgentExtractedFields(null, null, null, null, null, null, null, List.of());
    }

    public PlanAgentExtractedFields withDefaults() {
        return new PlanAgentExtractedFields(
            blankToNull(eventName),
            eventType,
            blankToNull(location),
            attendeeCount,
            planningBudget,
            eventDate,
            complexity,
            customServices == null ? List.of() : List.copyOf(customServices)
        );
    }

    private String blankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
