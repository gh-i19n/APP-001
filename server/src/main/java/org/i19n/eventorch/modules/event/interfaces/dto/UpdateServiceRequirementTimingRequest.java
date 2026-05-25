package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotNull;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

public record UpdateServiceRequirementTimingRequest(
    @NotNull ServiceTiming timing
) {}
