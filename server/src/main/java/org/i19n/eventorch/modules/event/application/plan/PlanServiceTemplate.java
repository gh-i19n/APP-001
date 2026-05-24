package org.i19n.eventorch.modules.event.application.plan;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.plan.enums.PlanComplexity;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.math.BigDecimal;
import java.util.Set;

@Getter
@RequiredArgsConstructor
public class PlanServiceTemplate {

    private final String key;
    private final String name;
    private final ServiceTiming timing;
    private final BigDecimal baseBudget;
    private final BigDecimal perAttendeeBudget;
    private final PlanComplexity minimumComplexity;
    private final Set<EventType> eventTypes;

    boolean appliesTo(EventType eventType, PlanComplexity complexity) {
        return eventTypes.contains(eventType) && complexity.ordinal() >= minimumComplexity.ordinal();
    }
}
