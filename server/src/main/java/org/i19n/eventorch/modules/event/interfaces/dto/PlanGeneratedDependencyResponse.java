package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.plan.model.PlanGeneratedDependency;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;

import java.util.UUID;

public record PlanGeneratedDependencyResponse(
    UUID id,
    UUID upstreamServiceId,
    UUID downstreamServiceId,
    DependencyType dependencyType,
    boolean blocking,
    int lagDays,
    boolean created
) {

    public static PlanGeneratedDependencyResponse from(PlanGeneratedDependency dependency) {
        return new PlanGeneratedDependencyResponse(
            dependency.getId(),
            dependency.getUpstreamServiceId(),
            dependency.getDownstreamServiceId(),
            dependency.getDependencyType(),
            dependency.isBlocking(),
            dependency.getLagDays(),
            dependency.isCreated()
        );
    }
}
