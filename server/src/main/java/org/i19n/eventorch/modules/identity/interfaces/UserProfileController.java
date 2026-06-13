package org.i19n.eventorch.modules.identity.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.application.UserProfileService;
import org.i19n.eventorch.modules.identity.interfaces.dto.CompleteOnboardingRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.RegistrationResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users/me")
@RequiredArgsConstructor
public class UserProfileController {

    private final UserProfileService userProfileService;
    private final TenantContext tenantContext;

    @PostMapping("/onboarding-complete")
    public ResponseEntity<ApiResponse<RegistrationResponse.UserSummary>> completeOnboarding(
        @RequestBody(required = false) CompleteOnboardingRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            userProfileService.completeOnboarding(tenantContext.getUserId(), tenantContext.getOrganizationId(), request)));
    }
}
