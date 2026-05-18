package org.i19n.eventorch.modules.event.application;

import org.i19n.eventorch.modules.event.domain.EventType;
import org.i19n.eventorch.modules.event.domain.ServiceTiming;

import java.math.BigDecimal;
import java.util.Set;

record PlanServiceTemplate(
    String key,
    String name,
    ServiceTiming timing,
    BigDecimal baseBudget,
    BigDecimal perAttendeeBudget,
    PlanComplexity minimumComplexity,
    Set<EventType> eventTypes
) {

    boolean appliesTo(EventType eventType, PlanComplexity complexity) {
        return eventTypes.contains(eventType) && complexity.ordinal() >= minimumComplexity.ordinal();
    }
}
