package org.i19n.eventorch.modules.event.domain.enums;

/**
 * Controls how a blocked task affects its downstream neighbours.
 */
public enum BlockPropagation {

    /** Downstream tasks are flagged at-risk but remain schedulable. */
    SOFT,

    /** Downstream tasks are cascade-blocked. */
    HARD
}
