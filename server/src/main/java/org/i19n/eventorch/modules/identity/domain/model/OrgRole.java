package org.i19n.eventorch.modules.identity.domain.model;

/**
 * A user's role within ONE organization. Lives on {@link OrganizationMembership},
 * never on the identity itself — the same person can be ORG_ADMIN at one
 * organization and ORG_MEMBER at another, and the two never interact.
 */
public enum OrgRole {
    ORG_ADMIN, ORG_MEMBER
}
