package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Records how a deliverable reached ACCEPTED, so a deemed (system-initiated)
 * acceptance is auditably distinct from a human sign-off. WAIVED is a status,
 * not an acceptance method — a waived deliverable was never accepted, it was
 * set aside — so it has no entry here.
 */
public enum DeliverableAcceptanceMethod {
    /** A person explicitly accepted the deliverable. */
    EXPLICIT,
    /** The deemed-acceptance sweep accepted it after its window elapsed. */
    DEEMED
}
