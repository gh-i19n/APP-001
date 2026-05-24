package org.i19n.eventorch.modules.event.application.plan.model;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.util.List;

@Getter
@RequiredArgsConstructor
public class PlanGenerationResult {

    private final int createdServices;
    private final int skippedServices;
    private final int createdDependencies;
    private final int skippedDependencies;
    private final List<PlanGeneratedService> services;
    private final List<PlanGeneratedDependency> dependencies;
}
