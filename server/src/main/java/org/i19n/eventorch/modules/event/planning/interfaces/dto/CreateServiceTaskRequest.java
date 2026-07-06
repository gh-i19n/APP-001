package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.NotBlank;

import java.time.LocalDate;
import java.util.UUID;

public record CreateServiceTaskRequest(
    @NotBlank String title,
    String description,
    String priority,
    UUID assignedTo,
    LocalDate dueDate
) {}

