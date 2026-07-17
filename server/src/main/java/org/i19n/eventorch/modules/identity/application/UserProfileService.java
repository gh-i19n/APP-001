package org.i19n.eventorch.modules.identity.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.domain.model.Organization;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.OrganizationRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.identity.interfaces.dto.CompleteOnboardingRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.RegistrationResponse;
import org.i19n.eventorch.modules.identity.interfaces.dto.UpdateProfileRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.UserProfileResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;


@Service
@RequiredArgsConstructor
public class UserProfileService {

    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final MembershipService membershipService;

    @Transactional
    public RegistrationResponse.UserSummary setUserType(UUID userId, UUID organizationId, String userType) {
        User user = userRepository.findByIdAndOrganizationId(userId, organizationId)
                .orElseThrow(() -> new IllegalStateException("User not found"));
        user.setUserType(userType);
        userRepository.save(user);
        return userSummary(user, organizationId);
    }

    @Transactional
    public RegistrationResponse.UserSummary completeOnboarding(UUID userId, UUID organizationId,
            CompleteOnboardingRequest request) {
        User user = userRepository.findByIdAndOrganizationId(userId, organizationId)
                .orElseThrow(() -> new IllegalStateException("User not found"));
        user.setOnboardingCompleted(true);
        if (request != null && request.userType() != null) {
            user.setUserType(request.userType());
        }
        userRepository.save(user);
        return userSummary(user, organizationId);
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(UUID userId, UUID organizationId) {
        User user = userRepository.findByIdAndOrganizationId(userId, organizationId)
                .orElseThrow(() -> new IllegalStateException("User not found"));
        Organization org = organizationRepository.findById(organizationId)
                .orElseThrow(() -> new IllegalStateException("Organization not found"));
        return UserProfileResponse.from(user, org, orgRoleOf(userId, organizationId));
    }

    @Transactional
    public UserProfileResponse updateProfile(UUID userId, UUID organizationId, UpdateProfileRequest request) {
        User user = userRepository.findByIdAndOrganizationId(userId, organizationId)
                .orElseThrow(() -> new IllegalStateException("User not found"));
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        userRepository.save(user);
        Organization org = organizationRepository.findById(organizationId)
                .orElseThrow(() -> new IllegalStateException("Organization not found"));
        return UserProfileResponse.from(user, org, orgRoleOf(userId, organizationId));
    }

    private RegistrationResponse.UserSummary userSummary(User user, UUID organizationId) {
        return new RegistrationResponse.UserSummary(
                user.getId(), user.getEmail(), user.getFirstName(), user.getLastName(),
                orgRoleOf(user.getId(), organizationId),
                user.isOnboardingCompleted(), user.getUserType());
    }

    /** The caller's role in the ACTIVE organization — per-membership, never global. */
    private String orgRoleOf(UUID userId, UUID organizationId) {
        return membershipService.find(userId, organizationId)
                .map(membership -> membership.getOrgRole().name())
                .orElse(null);
    }
}
