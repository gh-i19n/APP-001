package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Lighter projection for list views — omits description, venue details, and audit metadata.
 */
public record EventListResponse(
    UUID id,
    String slug,
    String eventCode,
    String name,
    EventType eventType,
    EventStatus status,
    EventPhaseStatesResponse phaseStates,
    EventStageStatesResponse stageStates,
    LocalDate startDate,
    LocalDate endDate,
    Integer attendeeCount,
    BigDecimal planningBudget,
    int totalServices,
    int completedServices,
    int blockedServices,
    Instant createdAt,
    List<String> myPermissions
) {
    public static EventListResponse from(Event event, List<String> myPermissions) {
        return new EventListResponse(
            event.getId(),
            event.getSlug(),
            event.getEventCode(),
            event.getName(),
            event.getEventType(),
            event.getStatus(),
            EventPhaseStatesResponse.from(event),
            EventStageStatesResponse.from(event),
            event.getStartDate(),
            event.getEndDate(),
            event.getAttendeeCount(),
            event.getPlanningBudget(),
            event.getTotalServices(),
            event.getCompletedServices(),
            event.getBlockedServices(),
            event.getCreatedAt(),
            myPermissions
        );
    }
}
