package org.i19n.eventorch.modules.event.domain;

/**
 * Deprecated task lifecycle status.
 * Kept for backward compatibility during transition to {@link ServiceStatus}.
 * Transitions are enforced by {@link TaskStatusStateMachine}.
 *
 * @deprecated Use {@link ServiceStatus} for new code.
 */
@Deprecated
public enum TaskStatus {

    NOT_ASSIGNED,
    ASSIGNED,
    CONFIRMED,
    IN_PROGRESS,
    COMPLETED,
    BLOCKED
}
