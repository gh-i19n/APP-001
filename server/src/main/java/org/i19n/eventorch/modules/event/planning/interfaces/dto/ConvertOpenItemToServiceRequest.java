package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;
import org.i19n.eventorch.modules.event.planning.domain.planning.OpenItemServiceConversion;

import java.util.UUID;

public record ConvertOpenItemToServiceRequest(
    OpenItemServiceConversion.ConversionMode mode,
    UUID targetServiceId,
    String serviceName,
    String workstreamId,
    Priority priority,
    String category,
    ServiceTiming timing,
    String description,
    String ownerRole,
    String requirementText
) {}
