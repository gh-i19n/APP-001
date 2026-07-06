package org.i19n.eventorch.modules.event.planning.domain.stateMachine;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventStatus;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Domain service that encodes the Event lifecycle.
 * Registered as a Spring bean so application services can inject it.
 * <pre>
 *   PLANNING → COORDINATION → EXECUTION → COMPLETED
 *      ↓           ↓              ↓
 *      └───────────┴──── CANCELLED ←────────┘
 * </pre>
 */
@Component
public class EventLifecycleStateMachine {

    private static final Map<EventStatus, Set<EventStatus>> TRANSITIONS = Map.of(
        EventStatus.PLANNING, Set.of(EventStatus.COORDINATION, EventStatus.CANCELLED),
        EventStatus.COORDINATION, Set.of(EventStatus.EXECUTION, EventStatus.CANCELLED),
        EventStatus.EXECUTION, Set.of(EventStatus.COMPLETED, EventStatus.CANCELLED),
        EventStatus.COMPLETED, Set.of(),
        EventStatus.CANCELLED, Set.of()
                                                                                );

    public Set<EventStatus> getAllowedTransitions(EventStatus current) {
        return TRANSITIONS.getOrDefault(current, Set.of());
    }

    public boolean isValidTransition(EventStatus current, EventStatus target) {
        return getAllowedTransitions(current).contains(target);
    }

    public String allowedList(EventStatus current) {
        return TRANSITIONS.getOrDefault(current, Set.of()).stream()
                          .map(Enum::name)
                          .collect(Collectors.joining(", "));
    }
}
