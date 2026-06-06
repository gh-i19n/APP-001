package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.i19n.eventorch.modules.event.domain.enums.EventType;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record CreateEventRequest(
    @NotBlank String name,
    String description,
    EventType eventType,
    String venueName,
    String venueAddress,
    String timezone,
    LocalDate startDate,
    LocalDate endDate,
    @Min(1) @Max(1_000_000) Integer attendeeCount,
    @DecimalMin("0.00") BigDecimal planningBudget,
    String corporateClient,
    String leadPlannerName,
    UUID leadPlannerId,
    String planningTeamJson,
    String clientContactsJson,
    LocalDate planningDeadline,
    String planningCurrency
) {}
