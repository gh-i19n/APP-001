package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.NotNull;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;

public record UpdateServiceRequirementTimingRequest(
    @NotNull ServiceTiming timing
) {}
