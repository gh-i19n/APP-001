package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.UUID;

public record UpdateTaskRequest(
    Long expectedVersion,
    @Size(max = 500) String title,
    String description,
    String stage,
    String status,
    String blockedReason,
    UUID assignedTo,
    UUID assignedPackageMemberId,
    Boolean clearAssignedTo,
    LocalDate dueDate,
    Boolean clearDueDate,
    String priority
) {}
