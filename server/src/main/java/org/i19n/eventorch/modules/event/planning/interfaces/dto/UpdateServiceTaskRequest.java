package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import java.time.LocalDate;
import java.util.UUID;

public record UpdateServiceTaskRequest(
    String title,
    String description,
    Boolean clearDescription,
    String status,
    String blockedReason,
    Boolean clearBlockedReason,
    String priority,
    UUID assignedTo,
    Boolean clearAssignedTo,
    LocalDate dueDate,
    Boolean clearDueDate
) {}
