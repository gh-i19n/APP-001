package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.PlanGeneratedDependency;
import org.i19n.eventorch.modules.event.domain.DependencyType;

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
            dependency.id(),
            dependency.upstreamServiceId(),
            dependency.downstreamServiceId(),
            dependency.dependencyType(),
            dependency.blocking(),
            dependency.lagDays(),
            dependency.created()
        );
    }
}
