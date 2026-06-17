package org.i19n.eventorch.modules.identity.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.identity.interfaces.dto.CompleteOnboardingRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.RegistrationResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserProfileService {

    private final UserRepository userRepository;

    @Transactional
    public RegistrationResponse.UserSummary setUserType(UUID userId, UUID organizationId, String userType) {
        User user = userRepository.findByIdAndOrganizationId(userId, organizationId)
            .orElseThrow(() -> new IllegalStateException("User not found"));
        user.setUserType(userType);
        userRepository.save(user);
        return new RegistrationResponse.UserSummary(
            user.getId(), user.getEmail(), user.getFirstName(), user.getLastName(),
            user.getRole(), user.isOnboardingCompleted(), user.getUserType()
        );
    }

    @Transactional
    public RegistrationResponse.UserSummary completeOnboarding(UUID userId, UUID organizationId, CompleteOnboardingRequest request) {
        User user = userRepository.findByIdAndOrganizationId(userId, organizationId)
            .orElseThrow(() -> new IllegalStateException("User not found"));
        user.setOnboardingCompleted(true);
        if (request != null && request.userType() != null) {
            user.setUserType(request.userType());
        }
        userRepository.save(user);
        return new RegistrationResponse.UserSummary(
            user.getId(), user.getEmail(), user.getFirstName(), user.getLastName(),
            user.getRole(), true, user.getUserType()
        );
    }
}
