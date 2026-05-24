package org.i19n.eventorch.modules.event.application.plan.model;

public record ProposedRisk(
    String description,
    String severity,
    String mitigation,
    String category,
    String sourceInBrief
) {}
