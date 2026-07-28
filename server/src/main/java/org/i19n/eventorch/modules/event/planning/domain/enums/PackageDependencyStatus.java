package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Tracks whether a dependency is still active, already satisfied, or no longer
 * relevant after a governed planning change.
 */
public enum PackageDependencyStatus {

    ACTIVE,
    SATISFIED,
    WAIVED
}
