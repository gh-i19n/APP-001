package org.i19n.eventorch.modules.identity.application;

import org.i19n.eventorch.modules.identity.domain.model.MembershipStatus;
import org.i19n.eventorch.modules.identity.domain.model.OrgRole;
import org.i19n.eventorch.modules.identity.domain.model.Organization;
import org.i19n.eventorch.modules.identity.domain.model.OrganizationMembership;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.OrganizationRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.identity.interfaces.dto.UpdateProfileRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.UserProfileResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class UserProfileServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private OrganizationRepository organizationRepository;

    @Mock
    private MembershipService membershipService;

    @InjectMocks
    private UserProfileService userProfileService;

    private OrganizationMembership membership(UUID userId, UUID organizationId, OrgRole role) {
        OrganizationMembership m = new OrganizationMembership();
        m.setUserId(userId);
        m.setOrganizationId(organizationId);
        m.setOrgRole(role);
        m.setStatus(MembershipStatus.ACTIVE);
        return m;
    }

    @Test
    void testGetProfileReturnsUserProfileWithOrgInfo() {
        // Arrange
        UUID userId = UUID.randomUUID();
        UUID organizationId = UUID.randomUUID();

        User user = new User();
        user.setId(userId);
        user.setEmail("john@example.com");
        user.setFirstName("John");
        user.setLastName("Doe");
        user.setOnboardingCompleted(true);
        user.setUserType("planner");
        user.setLastLoginAt(Instant.now());
        user.setCreatedAt(Instant.now().minusSeconds(86400));

        Organization org = new Organization();
        org.setId(organizationId);
        org.setName("Acme Corp");
        org.setSlug("acme-corp");

        when(userRepository.findByIdAndOrganizationId(userId, organizationId))
            .thenReturn(Optional.of(user));
        when(organizationRepository.findById(organizationId))
            .thenReturn(Optional.of(org));
        when(membershipService.find(userId, organizationId))
            .thenReturn(Optional.of(membership(userId, organizationId, OrgRole.ORG_MEMBER)));

        // Act
        UserProfileResponse response = userProfileService.getProfile(userId, organizationId);

        // Assert
        assertEquals("john@example.com", response.email());
        assertEquals("John", response.firstName());
        assertEquals("Doe", response.lastName());
        assertEquals("ORG_MEMBER", response.role());
        assertEquals("Acme Corp", response.organization().name());
        assertEquals("acme-corp", response.organization().slug());
    }

    @Test
    void testGetProfileThrowsWhenUserNotFound() {
        // Arrange
        UUID userId = UUID.randomUUID();
        UUID organizationId = UUID.randomUUID();

        when(userRepository.findByIdAndOrganizationId(userId, organizationId))
            .thenReturn(Optional.empty());

        // Act & Assert
        assertThrows(IllegalStateException.class,
            () -> userProfileService.getProfile(userId, organizationId));
    }

    @Test
    void testUpdateProfileTrimsAndPersisstsName() {
        // Arrange
        UUID userId = UUID.randomUUID();
        UUID organizationId = UUID.randomUUID();

        User user = new User();
        user.setId(userId);
        user.setEmail("jane@example.com");
        user.setFirstName("Jane");
        user.setLastName("Smith");
        user.setOnboardingCompleted(true);
        user.setUserType("admin");
        user.setLastLoginAt(Instant.now());
        user.setCreatedAt(Instant.now().minusSeconds(86400));

        Organization org = new Organization();
        org.setId(organizationId);
        org.setName("Test Org");
        org.setSlug("test-org");

        UpdateProfileRequest request = new UpdateProfileRequest("  Jane  ", "Doe  ");

        when(userRepository.findByIdAndOrganizationId(userId, organizationId))
            .thenReturn(Optional.of(user));
        when(organizationRepository.findById(organizationId))
            .thenReturn(Optional.of(org));
        when(membershipService.find(userId, organizationId))
            .thenReturn(Optional.of(membership(userId, organizationId, OrgRole.ORG_ADMIN)));

        // Act
        UserProfileResponse response = userProfileService.updateProfile(userId, organizationId, request);

        // Assert
        assertEquals("Jane", response.firstName());
        assertEquals("Doe", response.lastName());
        verify(userRepository).save(user);
    }
}
