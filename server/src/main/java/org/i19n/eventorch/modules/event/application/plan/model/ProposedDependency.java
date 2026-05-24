package org.i19n.eventorch.modules.event.application.plan.model;

import org.i19n.eventorch.modules.event.domain.enums.DependencyType;

public record ProposedDependency(
    String upstreamServiceName,
    String downstreamServiceName,
    DependencyType dependencyType,
    boolean blocking,
    int lagDays,
    String reason,
    String sourceInBrief
) {}
