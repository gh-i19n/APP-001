package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Names the business actions protected by event authorization.
 *
 * <p>These actions are deliberately more specific than a generic EDIT_PLAN
 * flag. A professional event team needs to distinguish portfolio governance,
 * package ownership, delivery work, commercial control, and acceptance.</p>
 */
public enum EventAuthorizationAction {
    VIEW_EVENT,
    VIEW_CONTROL_CENTRE,
    EDIT_CONCEPT,
    MANAGE_TEAM,
    GOVERN_COORDINATION,
    MANAGE_DEPENDENCIES,
    MANAGE_PACKAGE_TEAM,
    MANAGE_ASSIGNED_PACKAGE,
    SUBMIT_PACKAGE_FOR_REVIEW,
    CONFIRM_PACKAGE_PLAN,
    MANAGE_ASSIGNED_DELIVERY,
    MANAGE_SERVICE_SOURCING,
    ACCEPT_PACKAGE_OUTPUT,
    MANAGE_COMMERCIALS,
    MANAGE_RISKS,
    MANAGE_LIFECYCLE,
    APPROVE_PLAN,
    COMMENT,
    POST_TO_FEED
}
