package org.i19n.eventorch.modules.event.planning.domain.enums;

import java.util.EnumSet;
import java.util.Set;

/**
 * 19-state procurement-through-delivery lifecycle for a service requirement.
 * The planning decision (REQUIRED, OPTIONAL, NOT_APPLICABLE, etc.) lives on
 * {@code ServiceRequirement.status}. This field tracks where the service is in
 * the sourcing → assignment → delivery pipeline.
 *
 * Not every service passes through every state. For example, an internal
 * service skips sourcing/procurement; a previously-contracted vendor may be
 * assigned directly.
 */
public enum ServiceRequirementLifecycle {

    IDENTIFIED,
    DRAFT,
    DEFINED,
    PENDING_INTERNAL_APPROVAL,
    APPROVED_FOR_SOURCING,
    SOURCING,
    PROPOSALS_RECEIVED,
    PROVIDER_SELECTED,
    PENDING_CLIENT_APPROVAL,
    APPROVED,
    CONTRACTING,
    ASSIGNED,
    IN_PROGRESS,
    AT_RISK,
    DELIVERED,
    PENDING_ACCEPTANCE,
    ACCEPTED,
    INVOICED,
    PAID,
    CLOSED;

    private static final Set<ServiceRequirementLifecycle> ACTIVE_STATES = EnumSet.of(
        SOURCING, PROPOSALS_RECEIVED, PROVIDER_SELECTED,
        PENDING_CLIENT_APPROVAL, APPROVED, CONTRACTING,
        ASSIGNED, IN_PROGRESS, AT_RISK
    );

    private static final Set<ServiceRequirementLifecycle> TERMINAL_STATES = EnumSet.of(
        CLOSED
    );

    public boolean isActive() {
        return ACTIVE_STATES.contains(this);
    }

    public boolean isTerminal() {
        return TERMINAL_STATES.contains(this);
    }

    public boolean isBefore(ServiceRequirementLifecycle other) {
        return this.ordinal() < other.ordinal();
    }
}
