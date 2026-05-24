package org.i19n.eventorch.modules.event.application.plan.model;

import java.util.List;

public record PlanProposal(
    String rawBrief,
    BriefInterpretation briefData,
    List<ProposedService> services,
    List<ProposedDependency> dependencies,
    List<ProposedRisk> risks,
    List<String> missingFields
) {
    public PlanProposal {
        services = services == null ? List.of() : List.copyOf(services);
        dependencies = dependencies == null ? List.of() : List.copyOf(dependencies);
        risks = risks == null ? List.of() : List.copyOf(risks);
        missingFields = missingFields == null ? List.of() : List.copyOf(missingFields);
    }
}
