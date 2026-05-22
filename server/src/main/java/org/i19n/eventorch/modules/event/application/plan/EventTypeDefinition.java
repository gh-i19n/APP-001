package org.i19n.eventorch.modules.event.application.plan;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.enums.EventType;

import java.math.BigDecimal;
import java.util.List;

@Getter
@RequiredArgsConstructor
public class EventTypeDefinition {

    private final EventType eventType;
    private final String label;
    private final String summary;
    private final Integer defaultAttendeeCount;
    private final BigDecimal defaultPlanningBudget;
    private final List<String> readinessExpectations;
    private final List<ServiceReadinessRequirement> serviceReadinessRequirements;
    @Getter(AccessLevel.PACKAGE)
    private final List<PlanServiceTemplate> requiredServices;
    @Getter(AccessLevel.PACKAGE)
    private final List<PlanDependencyTemplate> defaultDependencies;

    public int requiredServiceCount() {
        return requiredServices.size();
    }

    public int defaultDependencyCount() {
        return defaultDependencies.size();
    }

    public List<PlanServiceTemplate> serviceTemplates() {
        return List.copyOf(requiredServices);
    }
}
