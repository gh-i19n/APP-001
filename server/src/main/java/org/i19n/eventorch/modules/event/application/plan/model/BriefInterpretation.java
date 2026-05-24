package org.i19n.eventorch.modules.event.application.plan.model;

import org.i19n.eventorch.modules.event.application.plan.enums.PlanComplexity;
import org.i19n.eventorch.modules.event.domain.enums.EventType;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record BriefInterpretation(
    String eventName,
    EventType eventType,
    LocalDate startDate,
    LocalDate endDate,
    String venueName,
    String venueAddress,
    Integer attendeeCount,
    BigDecimal planningBudget,
    String timezone,
    String description,
    List<String> agendaItems,
    List<String> tasks,
    List<String> mentionedServices,
    String rawBrief
) {
    public BriefInterpretation withDefaults() {
        return new BriefInterpretation(
            blankToNull(eventName),
            eventType,
            startDate,
            endDate,
            blankToNull(venueName),
            blankToNull(venueAddress),
            attendeeCount,
            planningBudget,
            timezone != null ? timezone : "Africa/Lagos",
            blankToNull(description),
            agendaItems == null ? List.of() : List.copyOf(agendaItems),
            tasks == null ? List.of() : List.copyOf(tasks),
            mentionedServices == null ? List.of() : List.copyOf(mentionedServices),
            rawBrief
        );
    }

    public static BriefInterpretation empty() {
        return new BriefInterpretation(null, null, null, null, null, null, null, null,
            null, null, List.of(), List.of(), List.of(), null);
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
