package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;

import java.util.List;

public record RiskTemplate(
    String slug,
    String risk,
    Priority defaultLikelihood,
    Priority defaultImpact,
    String defaultMitigation,
    List<String> linkedServiceSlugs
) {
    public RiskTemplate {
        linkedServiceSlugs = linkedServiceSlugs == null ? List.of() : List.copyOf(linkedServiceSlugs);
    }
}
