package org.i19n.eventorch.modules.event.intake.interfaces.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record ClassificationResponse(
    String category,
    String primarySubtype,
    List<String> secondarySubtypes,
    BigDecimal confidence,
    String reason,
    boolean isCorporateEvent,
    String rejectionMessage,
    UUID planId
) {

    public static ClassificationResponse from(
        org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification c) {
        return new ClassificationResponse(
            c.category(), c.primarySubtype(), c.secondarySubtypes(),
            c.confidence(), c.reason(), c.isCorporateEvent(), c.rejectionMessage(), null
        );
    }

    public static ClassificationResponse from(
        org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification c,
        UUID planId) {
        return new ClassificationResponse(
            c.category(), c.primarySubtype(), c.secondarySubtypes(),
            c.confidence(), c.reason(), c.isCorporateEvent(), c.rejectionMessage(), planId
        );
    }
}
