package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.application.port.OrgMembershipEventCleanupPort;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Component
@RequiredArgsConstructor
public class OrgMembershipEventCleanupAdapter implements OrgMembershipEventCleanupPort {

    private final EventTeamMemberRepository teamMemberRepository;

    @Override
    @Transactional
    public void removeUserFromOrganizationEvents(UUID userId, UUID organizationId) {
        teamMemberRepository.deleteByUserIdAndOrganizationId(userId, organizationId);
    }
}
