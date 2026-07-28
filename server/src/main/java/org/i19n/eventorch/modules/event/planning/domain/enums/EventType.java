package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * What kind of event this is. Values must match the {@code CHECK} constraint on
 * {@code eventorch.events.event_type} (see {@code V120__two_event_types.sql}).
 *
 * <p>Exactly two, and deliberately so. The previous values — CONFERENCE,
 * TRAINING_BOOTCAMP, PRODUCT_LAUNCH — described what an event was <em>about</em>
 * rather than what kind of event it was, which the brief already states far
 * better than a dropdown can. They also duplicated the corporate subtypes
 * retired alongside this change: a product launch was both an EventType and a
 * CorporateEventSubtype, with nothing deciding which governed.
 *
 * <p>This is not a planner's choice. It is derived when the Understanding of the
 * Brief is generated and shown read-only afterwards, because the brief is the
 * evidence for it — asking someone to classify the event before the brief has
 * been read is asking them to guess, and a wrong guess silently selects the
 * wrong catalog.
 */
public enum EventType {

    CORPORATE_EVENT,
    SOCIAL_EVENT
}
