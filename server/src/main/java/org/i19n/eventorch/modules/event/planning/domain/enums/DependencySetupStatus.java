package org.i19n.eventorch.modules.event.planning.domain.enums;

/** Planner progress through event-wide package and service dependency setup. */
public enum DependencySetupStatus {
    NOT_STARTED,
    DEFERRED,
    IN_PROGRESS,
    AI_REVIEW,
    COMPLETED
}
