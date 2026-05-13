package org.i19n.eventorch.modules.event.domain;

/**
 * Describes the nature of a dependency edge between two tasks.
 */
public enum DependencyType {

    /** Successor cannot start until predecessor finishes. */
    FINISH_TO_START,

    /** Successor and predecessor start simultaneously. */
    START_TO_START
}
