package org.i19n.eventorch.modules.event.domain.stateMachine;

import org.i19n.eventorch.modules.event.domain.enums.ServiceStatus;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Domain service that encodes the Service lifecycle.
 * Registered as a Spring bean so application services can inject it.
 * <pre>
 *   NOT_ASSIGNED → ASSIGNED → CONFIRMED → IN_PROGRESS → COMPLETED
 *                                    ↕
 *                                 BLOCKED → IN_PROGRESS
 * </pre>
 */
@Component
public class ServiceStatusStateMachine {

    private static final Map<ServiceStatus, Set<ServiceStatus>> TRANSITIONS = Map.of(
        ServiceStatus.NOT_ASSIGNED, Set.of(ServiceStatus.ASSIGNED),
        ServiceStatus.ASSIGNED,     Set.of(ServiceStatus.CONFIRMED, ServiceStatus.NOT_ASSIGNED),
        ServiceStatus.CONFIRMED,    Set.of(ServiceStatus.IN_PROGRESS, ServiceStatus.ASSIGNED),
        ServiceStatus.IN_PROGRESS,  Set.of(ServiceStatus.COMPLETED, ServiceStatus.BLOCKED),
        ServiceStatus.BLOCKED,      Set.of(ServiceStatus.IN_PROGRESS, ServiceStatus.ASSIGNED),
        ServiceStatus.COMPLETED,    Set.of()
    );

    public Set<ServiceStatus> getAllowedTransitions(ServiceStatus current) {
        return TRANSITIONS.getOrDefault(current, Set.of());
    }

    public boolean isValidTransition(ServiceStatus current, ServiceStatus target) {
        return getAllowedTransitions(current).contains(target);
    }

    public String allowedList(ServiceStatus current) {
        return TRANSITIONS.getOrDefault(current, Set.of()).stream()
            .map(Enum::name)
            .collect(Collectors.joining(", "));
    }
}
