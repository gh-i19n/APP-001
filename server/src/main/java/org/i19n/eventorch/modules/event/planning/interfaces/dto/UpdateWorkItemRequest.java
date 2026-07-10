package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.UUID;

public record UpdateWorkItemRequest(
    Long expectedVersion,
    @Size(max = 500) String title,
    String description,
    String stage,
    String status,
    UUID assignedTo,
    Boolean clearAssignedTo,
    LocalDate dueDate,
    Boolean clearDueDate,
    String priority
) {}
