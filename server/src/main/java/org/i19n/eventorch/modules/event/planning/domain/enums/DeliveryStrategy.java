package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Describes how a delivery package's outcome will be fulfilled without
 * pretending every outcome is a purchased external service.
 */
public enum DeliveryStrategy {
    UNDECIDED,
    INTERNAL,
    EXTERNAL,
    HYBRID,
    CLIENT_DIRECT,
    SPONSORED,
    IN_KIND
}

