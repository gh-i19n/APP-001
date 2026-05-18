package org.i19n.eventorch.modules.event.domain.enums;

/**
 * Lifecycle status of a Service within an event.
 * Transitions are enforced by {@link ServiceStatusStateMachine}.
 */
public enum ServiceStatus {

    NOT_ASSIGNED,
    ASSIGNED,
    CONFIRMED,
    IN_PROGRESS,
    BLOCKED,
    COMPLETED
}
