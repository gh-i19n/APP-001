package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Tracks the business lifecycle of an accountable delivery outcome.
 * Risk and blocking are kept in PackageHealth so lifecycle does not jump
 * backwards merely because execution encounters an exception.
 */
public enum DeliveryPackageStatus {
    DRAFT,
    PLANNED,
    READY,
    ACTIVE,
    DELIVERED,
    ACCEPTED,
    CLOSED,
    CANCELLED
}

