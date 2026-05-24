package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.plan.model.PlanGenerationResult;

import java.util.List;

public record PlanGenerationResponse(
    int createdServices,
    int skippedServices,
    int createdDependencies,
    int skippedDependencies,
    List<PlanGeneratedServiceResponse> services,
    List<PlanGeneratedDependencyResponse> dependencies
) {

    public static PlanGenerationResponse from(PlanGenerationResult result) {
        return new PlanGenerationResponse(
            result.getCreatedServices(),
            result.getSkippedServices(),
            result.getCreatedDependencies(),
            result.getSkippedDependencies(),
            result.getServices().stream().map(PlanGeneratedServiceResponse::from).toList(),
            result.getDependencies().stream().map(PlanGeneratedDependencyResponse::from).toList()
        );
    }
}
