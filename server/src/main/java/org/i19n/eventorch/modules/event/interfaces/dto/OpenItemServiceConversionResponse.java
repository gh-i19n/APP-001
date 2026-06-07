package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.domain.planning.OpenItemServiceConversion;
import org.i19n.eventorch.modules.event.domain.planning.ServiceRequirement;

import java.time.Instant;
import java.util.UUID;

public record OpenItemServiceConversionResponse(
    UUID conversionId,
    OpenItemServiceConversion.SourceType sourceType,
    UUID sourceId,
    OpenItemServiceConversion.ConversionMode mode,
    UUID serviceRequirementId,
    String serviceName,
    Instant convertedAt
) {
    public static OpenItemServiceConversionResponse from(
        OpenItemServiceConversion conversion,
        ServiceRequirement service
    ) {
        return new OpenItemServiceConversionResponse(
            conversion.getId(),
            conversion.getSourceType(),
            conversion.getSourceId(),
            conversion.getConversionMode(),
            service.getId(),
            service.getServiceName(),
            conversion.getCreatedAt()
        );
    }
}
