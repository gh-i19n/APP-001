package org.i19n.eventorch.modules.identity.domain.model;

/**
 * Lifecycle of an organization membership. Only ACTIVE memberships grant any
 * access; SUSPENDED keeps the row (and its history) while denying login into
 * that organization and failing token refreshes pinned to it.
 */
public enum MembershipStatus {
    ACTIVE, SUSPENDED
}
