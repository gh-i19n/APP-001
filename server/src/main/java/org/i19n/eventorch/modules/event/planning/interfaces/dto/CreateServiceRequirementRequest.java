package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;

public record CreateServiceRequirementRequest(
    @NotBlank String serviceName,
    EventCapability capabilityType,
    Priority priority,
    String category,
    ServiceTiming timing,
    String description,
    String ownerRole
) {}
