package org.i19n.eventorch.modules.event.intake.application.extraction.model;

import java.math.BigDecimal;
import java.util.List;

public record CorporateEventClassification(
    String category,
    String primarySubtype,
    List<String> secondarySubtypes,
    BigDecimal confidence,
    String reason,
    boolean isCorporateEvent,
    String rejectionMessage
) {

    public static CorporateEventClassification unsupported(String reason) {
        return new CorporateEventClassification(
            "UNSUPPORTED", null, List.of(), BigDecimal.ZERO,
            reason, false,
            "This version of Eventorch currently supports corporate events only. "
                + reason
                + " Please provide a corporate event brief or select a future supported category."
        );
    }

    public static CorporateEventClassification empty() {
        return new CorporateEventClassification(
            "CORPORATE_EVENT", null, List.of(), null, null, true, null
        );
    }
}
