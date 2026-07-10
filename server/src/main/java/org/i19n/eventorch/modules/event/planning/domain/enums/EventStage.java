package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * The 5C event lifecycle (ADR-014). Declaration order is lifecycle order —
 * {@code currentStage} derivation depends on it.
 */
public enum EventStage {
    CONCEPT,
    COORDINATION,
    CONTROL,
    CULMINATION,
    CLOSEOUT
}
