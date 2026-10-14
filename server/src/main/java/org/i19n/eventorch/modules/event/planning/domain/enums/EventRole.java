package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * What a team member is allowed to do on one event, from most to least
 * authority.
 *
 * The Lead Planner owns event-wide decisions. Package and service leads are
 * record assignments. DELIVERY_LEAD remains only to read pre-migration data;
 * new assignments are rejected and migrated to custom event roles.
 */
public enum EventRole {
    LEAD_PLANNER,
    DELIVERY_LEAD,
    COLLABORATOR,
    REVIEWER,
    OBSERVER
}
