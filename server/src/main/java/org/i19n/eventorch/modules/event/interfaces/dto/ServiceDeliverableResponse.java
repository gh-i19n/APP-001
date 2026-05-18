package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.domain.enums.DeliverableStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record ServiceDeliverableResponse(
    UUID id,
    UUID serviceId,
    String description,
    DeliverableStatus status,
    LocalDate dueDate,
    Instant createdAt,
    Instant updatedAt
) {}
