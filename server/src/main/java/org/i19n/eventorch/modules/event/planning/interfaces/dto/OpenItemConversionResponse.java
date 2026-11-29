package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.planning.OpenItemConversion;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;

import java.time.Instant;
import java.util.UUID;

public record OpenItemConversionResponse(
    UUID conversionId,
    OpenItemConversion.SourceType sourceType,
    UUID sourceId,
    OpenItemConversion.TargetType targetType,
    UUID riskItemId,
    String riskDescription,
    Instant convertedAt
) {
    public static OpenItemConversionResponse fromRisk(
        OpenItemConversion conversion,
        RiskItem risk
    ) {
        return new OpenItemConversionResponse(
            conversion.getId(),
            conversion.getSourceType(),
            conversion.getSourceId(),
            OpenItemConversion.TargetType.RISK,
            risk.getId(),
            risk.getRisk(),
            conversion.getCreatedAt()
        );
    }
}
