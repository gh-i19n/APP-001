package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.planning.OpenItemServiceConversion;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;

import java.time.Instant;
import java.util.UUID;

public record OpenItemServiceConversionResponse(
    UUID conversionId,
    OpenItemServiceConversion.SourceType sourceType,
    UUID sourceId,
    OpenItemServiceConversion.ConversionMode mode,
    OpenItemServiceConversion.TargetType targetType,
    UUID serviceRequirementId,
    String serviceName,
    UUID constraintEntryId,
    UUID riskItemId,
    String riskDescription,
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
            conversion.getTargetType() != null
                ? conversion.getTargetType()
                : OpenItemServiceConversion.TargetType.SERVICE_REQUIREMENT,
            service.getId(),
            service.getServiceName(),
            conversion.getConstraintEntryId(),
            null,
            null,
            conversion.getCreatedAt()
        );
    }

    public static OpenItemServiceConversionResponse fromRisk(
        OpenItemServiceConversion conversion,
        RiskItem risk
    ) {
        return new OpenItemServiceConversionResponse(
            conversion.getId(),
            conversion.getSourceType(),
            conversion.getSourceId(),
            null,
            OpenItemServiceConversion.TargetType.RISK,
            null,
            null,
            null,
            risk.getId(),
            risk.getRisk(),
            conversion.getCreatedAt()
        );
    }
}
