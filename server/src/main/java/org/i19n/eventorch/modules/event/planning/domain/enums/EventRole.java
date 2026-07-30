package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * What a team member is allowed to do on one event, from most to least
 * authority.
 *
 * DELIVERY_LEAD was WORKSTREAM_LEAD before workstreams were removed. The name
 * changed; the permission tier did not — it still grants EDIT_PLAN and still
 * sits between the lead planner and a single service's owner. It is a level of
 * authority, not a position in a structure, which is why it outlived the
 * structure it was named after.
 */
public enum EventRole {
    LEAD_PLANNER,
    DELIVERY_LEAD,
    COLLABORATOR,
    REVIEWER,
    OBSERVER
}
