package org.i19n.eventorch.modules.organization.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.organization.domain.model.User;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.i19n.eventorch.modules.organization.interfaces.dto.CompleteOnboardingRequest;
import org.i19n.eventorch.modules.organization.interfaces.dto.RegistrationResponse;
import org.i19n.eventorch.shared.dto.ApiResponse;
import org.i19n.eventorch.shared.infrastructure.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/users/me")
@RequiredArgsConstructor
public class UserProfileController {

    private final UserRepository userRepository;
    private final TenantContext tenantContext;

    @PostMapping("/onboarding-complete")
    @Transactional
    public ResponseEntity<ApiResponse<RegistrationResponse.UserSummary>> completeOnboarding(
        @RequestBody(required = false) CompleteOnboardingRequest request
    ) {
        User user = userRepository.findByIdAndOrganizationId(
                tenantContext.getUserId(), tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalStateException("User not found"));
        user.setOnboardingCompleted(true);
        if (request != null && request.userType() != null) {
            user.setUserType(request.userType());
        }
        userRepository.save(user);
        return ResponseEntity.ok(ApiResponse.success(new RegistrationResponse.UserSummary(
            user.getId(),
            user.getEmail(),
            user.getFirstName(),
            user.getLastName(),
            user.getRole(),
            true,
            user.getUserType()
        )));
    }
}
