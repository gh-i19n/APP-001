package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.domain.model.ServiceDependency;

import java.util.UUID;

public record DependencyResponse(
    UUID id,
    UUID upstreamServiceId,
    UUID downstreamServiceId,
    DependencyType dependencyType,
    boolean isBlocking,
    int lagDays,
    boolean critical,
    String reason
) {
    public static DependencyResponse from(ServiceDependency dep) {
        return new DependencyResponse(
            dep.getId(),
            dep.getUpstreamServiceId(),
            dep.getDownstreamServiceId(),
            dep.getDependencyType(),
            dep.isBlocking(),
            dep.getLagDays(),
            dep.isCritical(),
            dep.getReason()
        );
    }
}
