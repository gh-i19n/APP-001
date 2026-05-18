package org.i19n.eventorch.modules.event.domain.enums;

/**
 * Categorization of an orchestrated event. Values must match the
 * {@code CHECK} constraint on {@code eventorch.events.event_type}.
 */
public enum EventType {

    CORPORATE_EVENT,
    WEDDING,
    CONFERENCE,
    FESTIVAL,
    TRAINING_BOOTCAMP,
    PRODUCT_LAUNCH,
    INTERNAL_OPS,
    OTHER
}
