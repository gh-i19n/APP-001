package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.BlockPropagation;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record EventResponse(
    UUID id,
    String slug,
    String eventCode,
    String name,
    String description,
    EventType eventType,
    EventStatus status,
    EventPhaseStatesResponse phaseStates,
    EventStageStatesResponse stageStates,
    BlockPropagation blockPropagation,
    String venueName,
    String venueAddress,
    String timezone,
    LocalDate startDate,
    LocalDate endDate,
    Integer attendeeCount,
    BigDecimal planningBudget,
    int totalServices,
    int completedServices,
    int blockedServices,
    Instant plannerApprovedAt,
    boolean planningBudgetOverrideAcknowledged,
    String corporateClient,
    String leadPlannerName,
    UUID leadPlannerId,
    LocalDate planningDeadline,
    String planningCurrency,
    UUID createdBy,
    Instant createdAt,
    Instant updatedAt,
    UUID organizationId,
    /** The caller's event role (null for org admins with no team row). */
    String myEventRole,
    /** The caller's effective event permissions, for UI gating. */
    List<String> myPermissions
) {
    public static EventResponse from(Event event) {
        return from(event, null, List.of());
    }

    public static EventResponse from(Event event, String myEventRole, List<String> myPermissions) {
        return new EventResponse(
            event.getId(),
            event.getSlug(),
            event.getEventCode(),
            event.getName(),
            event.getDescription(),
            event.getEventType(),
            event.getStatus(),
            EventPhaseStatesResponse.from(event),
            EventStageStatesResponse.from(event),
            event.getBlockPropagation(),
            event.getVenueName(),
            event.getVenueAddress(),
            event.getTimezone(),
            event.getStartDate(),
            event.getEndDate(),
            event.getAttendeeCount(),
            event.getPlanningBudget(),
            event.getTotalServices(),
            event.getCompletedServices(),
            event.getBlockedServices(),
            event.getPlannerApprovedAt(),
            event.isPlanningBudgetOverrideAcknowledged(),
            event.getCorporateClient(),
            event.getLeadPlannerName(),
            event.getLeadPlannerId(),
            event.getPlanningDeadline(),
            event.getPlanningCurrency(),
            event.getCreatedBy(),
            event.getCreatedAt(),
            event.getUpdatedAt(),
            event.getOrganizationId(),
            myEventRole,
            myPermissions != null ? myPermissions : List.of()
        );
    }
}
