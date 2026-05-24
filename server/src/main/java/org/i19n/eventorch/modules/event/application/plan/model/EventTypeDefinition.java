package org.i19n.eventorch.modules.event.application.plan.model;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.plan.PlanDependencyTemplate;
import org.i19n.eventorch.modules.event.application.plan.PlanServiceTemplate;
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
    private final List<PlanServiceTemplate> requiredServices;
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
