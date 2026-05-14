package org.i19n.eventorch.modules.event.domain;

import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Domain service that encodes the deprecated Task lifecycle.
 * Kept for backward compatibility during transition to {@link ServiceStatusStateMachine}.
 *
 * @deprecated Use {@link ServiceStatusStateMachine} for new code.
 */
@Component
@Deprecated
public class TaskStatusStateMachine {

    private static final Map<TaskStatus, Set<TaskStatus>> TRANSITIONS = Map.of(
        TaskStatus.NOT_ASSIGNED, Set.of(TaskStatus.ASSIGNED),
        TaskStatus.ASSIGNED,     Set.of(TaskStatus.CONFIRMED, TaskStatus.NOT_ASSIGNED),
        TaskStatus.CONFIRMED,    Set.of(TaskStatus.IN_PROGRESS, TaskStatus.ASSIGNED),
        TaskStatus.IN_PROGRESS,  Set.of(TaskStatus.COMPLETED, TaskStatus.BLOCKED),
        TaskStatus.BLOCKED,      Set.of(TaskStatus.IN_PROGRESS, TaskStatus.ASSIGNED),
        TaskStatus.COMPLETED,    Set.of()
    );

    public Set<TaskStatus> getAllowedTransitions(TaskStatus current) {
        return TRANSITIONS.getOrDefault(current, Set.of());
    }

    public boolean isValidTransition(TaskStatus current, TaskStatus target) {
        return getAllowedTransitions(current).contains(target);
    }

    public String allowedList(TaskStatus current) {
        return TRANSITIONS.getOrDefault(current, Set.of()).stream()
            .map(Enum::name)
            .collect(Collectors.joining(", "));
    }
}
