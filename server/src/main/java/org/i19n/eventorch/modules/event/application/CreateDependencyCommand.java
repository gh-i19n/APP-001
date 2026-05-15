package org.i19n.eventorch.modules.event.application;

import org.i19n.eventorch.modules.event.domain.DependencyType;

import java.util.UUID;

public record CreateDependencyCommand(
    UUID upstreamServiceId,
    UUID downstreamServiceId,
    DependencyType dependencyType,
    boolean isBlocking,
    int lagDays
) {}
