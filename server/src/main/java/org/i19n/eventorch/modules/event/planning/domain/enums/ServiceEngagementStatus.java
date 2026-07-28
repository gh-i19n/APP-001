package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Tracks only the external provider relationship. Package lifecycle and
 * invoicing are deliberately owned by their own models.
 */
public enum ServiceEngagementStatus {
    NEED_IDENTIFIED,
    BRIEF_READY,
    SOURCING,
    QUOTES_RECEIVED,
    RECOMMENDED,
    AWARD_PENDING,
    AWARDED,
    CONTRACTED,
    IN_DELIVERY,
    DELIVERED,
    ACCEPTED,
    CLOSED,
    CANCELLED
}

