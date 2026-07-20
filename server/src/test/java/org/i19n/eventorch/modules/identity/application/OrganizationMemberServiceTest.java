package org.i19n.eventorch.modules.identity.application;

import org.i19n.eventorch.modules.identity.application.port.OrgMembershipEventCleanupPort;
import org.i19n.eventorch.modules.identity.domain.model.MembershipStatus;
import org.i19n.eventorch.modules.identity.domain.model.OrgRole;
import org.i19n.eventorch.modules.identity.domain.model.OrganizationMembership;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.OrganizationMembershipRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrganizationMemberServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private OrganizationMembershipRepository membershipRepository;
    @Mock private OrgMembershipEventCleanupPort eventCleanupPort;

    private OrganizationMemberService newService() {
        return new OrganizationMemberService(userRepository, membershipRepository, eventCleanupPort);
    }

    private OrganizationMembership membership(UUID userId, UUID orgId, OrgRole role) {
        OrganizationMembership m = new OrganizationMembership();
        m.setUserId(userId);
        m.setOrganizationId(orgId);
        m.setOrgRole(role);
        m.setStatus(MembershipStatus.ACTIVE);
        return m;
    }

    @Test
    void addMemberRejectsUnknownEmail() {
        OrganizationMemberService service = newService();
        UUID orgId = UUID.randomUUID();
        when(userRepository.findByEmail("ghost@example.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.addMember(orgId, "ghost@example.com", OrgRole.ORG_MEMBER))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("No account");
        verify(membershipRepository, never()).save(any());
    }

    @Test
    void addMemberAttachesExistingIdentity() {
        OrganizationMemberService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        User user = new User();
        user.setId(userId);
        user.setEmail("real@example.com");
        user.setFirstName("Real");
        user.setLastName("Person");

        when(userRepository.findByEmail("real@example.com")).thenReturn(Optional.of(user));
        when(membershipRepository.findByUserIdAndOrganizationId(userId, orgId)).thenReturn(Optional.empty());
        when(membershipRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        OrganizationMemberService.MemberDto dto = service.addMember(orgId, "real@example.com", OrgRole.ORG_MEMBER);

        assertThat(dto.userId()).isEqualTo(userId);
        assertThat(dto.orgRole()).isEqualTo("ORG_MEMBER");
    }

    @Test
    void cannotDemoteTheLastAdmin() {
        OrganizationMemberService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        when(membershipRepository.findByUserIdAndOrganizationId(userId, orgId))
            .thenReturn(Optional.of(membership(userId, orgId, OrgRole.ORG_ADMIN)));
        when(membershipRepository.countByOrganizationIdAndOrgRoleAndStatus(
            orgId, OrgRole.ORG_ADMIN, MembershipStatus.ACTIVE)).thenReturn(1L);

        assertThatThrownBy(() -> service.updateMemberRole(orgId, userId, OrgRole.ORG_MEMBER))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("at least one admin");
    }

    @Test
    void removeMemberDeletesMembershipAndEventRowsButNotIdentity() {
        OrganizationMemberService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        when(membershipRepository.findByUserIdAndOrganizationId(userId, orgId))
            .thenReturn(Optional.of(membership(userId, orgId, OrgRole.ORG_MEMBER)));

        service.removeMember(orgId, userId);

        verify(membershipRepository).delete(any(OrganizationMembership.class));
        verify(eventCleanupPort).removeUserFromOrganizationEvents(userId, orgId);
        verify(userRepository, never()).delete(any());
    }
}
