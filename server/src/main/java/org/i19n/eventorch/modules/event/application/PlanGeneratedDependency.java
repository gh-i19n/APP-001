package org.i19n.eventorch.modules.event.application;

import org.i19n.eventorch.modules.event.domain.DependencyType;

import java.util.UUID;

public record PlanGeneratedDependency(
    UUID id,
    UUID upstreamServiceId,
    UUID downstreamServiceId,
    DependencyType dependencyType,
    boolean blocking,
    int lagDays,
    boolean created
) {}
