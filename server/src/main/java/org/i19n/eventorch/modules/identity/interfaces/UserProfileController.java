package org.i19n.eventorch.modules.identity.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.application.UserProfileService;
import org.i19n.eventorch.modules.identity.interfaces.dto.CompleteOnboardingRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.RegistrationResponse;
import org.i19n.eventorch.modules.identity.interfaces.dto.SetUserTypeRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.UpdateProfileRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.UserProfileResponse;
import jakarta.validation.Valid;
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

    @PatchMapping("/user-type")
    public ResponseEntity<ApiResponse<RegistrationResponse.UserSummary>> setUserType(
        @RequestBody SetUserTypeRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            userProfileService.setUserType(
                tenantContext.getUserId(),
                tenantContext.getOrganizationId(),
                request.userType()
            )
        ));
    }

    @PostMapping("/onboarding-complete")
    public ResponseEntity<ApiResponse<RegistrationResponse.UserSummary>> completeOnboarding(
        @RequestBody(required = false) CompleteOnboardingRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            userProfileService.completeOnboarding(tenantContext.getUserId(), tenantContext.getOrganizationId(), request)));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<UserProfileResponse>> getProfile() {
        return ResponseEntity.ok(ApiResponse.success(
            userProfileService.getProfile(tenantContext.getUserId(), tenantContext.getOrganizationId())));
    }

    @PatchMapping
    public ResponseEntity<ApiResponse<UserProfileResponse>> updateProfile(
        @Valid @RequestBody UpdateProfileRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            userProfileService.updateProfile(tenantContext.getUserId(), tenantContext.getOrganizationId(), request)));
    }
}
