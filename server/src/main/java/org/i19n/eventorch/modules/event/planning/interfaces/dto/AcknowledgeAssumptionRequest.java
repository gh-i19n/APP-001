package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;

public record AcknowledgeAssumptionRequest(
        String assumption,
        String basis
) {
    public CorporateEventNormalization.AssumptionItem toAssumptionItem() {
        return new CorporateEventNormalization.AssumptionItem(assumption, basis, true);
    }
}
