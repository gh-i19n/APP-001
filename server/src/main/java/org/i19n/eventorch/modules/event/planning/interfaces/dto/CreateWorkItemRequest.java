package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.UUID;

public record CreateWorkItemRequest(
    @NotBlank @Size(max = 500) String title,
    String description,
    String stage,
    UUID assignedTo,
    LocalDate dueDate,
    String priority
) {}
