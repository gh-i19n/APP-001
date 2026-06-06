package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.domain.enums.BlockPropagation;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.domain.enums.EventType;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record EventResponse(
    UUID id,
    String slug,
    String eventCode,
    String name,
    String description,
    String briefRawText,
    EventType eventType,
    EventStatus status,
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
    String planningTeamJson,
    String clientContactsJson,
    LocalDate planningDeadline,
    String planningCurrency,
    UUID createdBy,
    Instant createdAt,
    Instant updatedAt,
    UUID organizationId
) {
    public static EventResponse from(Event event) {
        return new EventResponse(
            event.getId(),
            event.getSlug(),
            event.getEventCode(),
            event.getName(),
            event.getDescription(),
            event.getBrief() == null ? null : event.getBrief().getRawText(),
            event.getEventType(),
            event.getStatus(),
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
            event.getPlanningTeamJson(),
            event.getClientContactsJson(),
            event.getPlanningDeadline(),
            event.getPlanningCurrency(),
            event.getCreatedBy(),
            event.getCreatedAt(),
            event.getUpdatedAt(),
            event.getOrganizationId()
        );
    }
}
