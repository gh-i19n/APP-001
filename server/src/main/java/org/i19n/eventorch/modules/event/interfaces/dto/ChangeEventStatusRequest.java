package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotNull;
import org.i19n.eventorch.modules.event.domain.EventStatus;

public record ChangeEventStatusRequest(
    @NotNull EventStatus newStatus,
    String reason
) {}
