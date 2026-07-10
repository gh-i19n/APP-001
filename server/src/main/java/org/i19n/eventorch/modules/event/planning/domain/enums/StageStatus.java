package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Status of one lifecycle stage (ADR-014). Stages are places, not locks —
 * these values drive the stepper, gates, and readiness; they never restrict
 * navigation.
 */
public enum StageStatus {
    NOT_STARTED,
    IN_PROGRESS,
    READY_FOR_GATE,
    COMPLETE
}
