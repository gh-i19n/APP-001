package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.i19n.eventorch.modules.event.domain.DeliverableStatus;

import java.time.LocalDate;

public record DeliverableRequest(
    @NotBlank String description,
    @NotNull DeliverableStatus status,
    LocalDate dueDate
) {}
