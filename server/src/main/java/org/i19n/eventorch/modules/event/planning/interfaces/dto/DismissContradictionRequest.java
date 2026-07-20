package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;

public record DismissContradictionRequest(
        String field1,
        String value1,
        String field2,
        String value2,
        String resolution
) {
    public CorporateEventNormalization.ContradictionItem toContradictionItem() {
        return new CorporateEventNormalization.ContradictionItem(
                field1, value1, field2, value2, resolution);
    }
}
