package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.domain.DependencyType;
import org.i19n.eventorch.modules.event.domain.ServiceDependency;

import java.util.UUID;

public record DependencyResponse(
    UUID id,
    UUID upstreamServiceId,
    UUID downstreamServiceId,
    DependencyType dependencyType,
    boolean isBlocking,
    int lagDays
) {
    public static DependencyResponse from(ServiceDependency dep) {
        return new DependencyResponse(
            dep.getId(),
            dep.getUpstreamServiceId(),
            dep.getDownstreamServiceId(),
            dep.getDependencyType(),
            dep.isBlocking(),
            dep.getLagDays()
        );
    }
}