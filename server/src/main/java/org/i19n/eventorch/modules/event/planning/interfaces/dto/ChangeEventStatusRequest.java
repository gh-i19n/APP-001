package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.NotNull;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStatus;

public record ChangeEventStatusRequest(
    @NotNull EventStatus newStatus
) {}
