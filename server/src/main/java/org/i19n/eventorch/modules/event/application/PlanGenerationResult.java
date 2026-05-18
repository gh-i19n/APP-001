package org.i19n.eventorch.modules.event.application;

import java.util.List;

public record PlanGenerationResult(
    int createdServices,
    int skippedServices,
    int createdDependencies,
    int skippedDependencies,
    List<PlanGeneratedService> services,
    List<PlanGeneratedDependency> dependencies
) {}
