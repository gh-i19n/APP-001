package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Lifecycle stage of an event aggregate.
 * Stages are the three operational phases of the platform plus terminal states.
 * Transitions are enforced by {@link EventLifecycleStateMachine}.
 */
public enum EventStatus {

    /** Building the blueprint: defining services, wiring dependencies. */
    PLANNING,

    /** Blueprint locked: assigning providers, tracking service readiness. */
    COORDINATION,

    /** Live operations during the actual event. */
    EXECUTION,

    /** All services completed, event successfully delivered. */
    COMPLETED,

    /** Event cancelled at any stage. */
    CANCELLED
}
