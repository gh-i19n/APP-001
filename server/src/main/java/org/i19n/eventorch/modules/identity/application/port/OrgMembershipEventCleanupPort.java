package org.i19n.eventorch.modules.identity.application.port;

import java.util.UUID;

/**
 * Lets the identity module detach a user from an organization's event teams
 * when their membership is removed, without reaching into the event-planning
 * infrastructure directly. Implemented by an adapter in the event module.
 */
public interface OrgMembershipEventCleanupPort {

    /** Removes the user's event team-member rows for every event in the organization. */
    void removeUserFromOrganizationEvents(UUID userId, UUID organizationId);
}
