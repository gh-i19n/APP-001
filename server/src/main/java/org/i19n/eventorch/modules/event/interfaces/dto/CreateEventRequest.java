package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import org.i19n.eventorch.modules.event.domain.enums.EventType;

import java.time.LocalDate;

public record CreateEventRequest(
    @NotBlank String name,
    String description,
    EventType eventType,
    String venueName,
    String venueAddress,
    String timezone,
    LocalDate startDate,
    LocalDate endDate
) {}
