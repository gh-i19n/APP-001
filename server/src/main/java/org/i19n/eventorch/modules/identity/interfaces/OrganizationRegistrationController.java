package org.i19n.eventorch.modules.identity.interfaces;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.application.AuthenticationTokenService;
import org.i19n.eventorch.modules.identity.application.OrganizationAuthenticationService;
import org.i19n.eventorch.modules.identity.application.OrganizationRegistrationService;
import org.i19n.eventorch.modules.identity.application.PasswordRecoveryService;
import org.i19n.eventorch.modules.identity.interfaces.dto.LoginRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.RefreshTokenRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.RegisterOrganizationRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.RegistrationResponse;
import org.i19n.eventorch.modules.identity.interfaces.dto.RequestPasswordResetRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.ResetPasswordRequest;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class OrganizationRegistrationController {

    private final OrganizationRegistrationService registrationService;
    private final OrganizationAuthenticationService authenticationService;
    private final AuthenticationTokenService authenticationTokenService;
    private final PasswordRecoveryService passwordRecoveryService;

    @PostMapping("/authentication/register")
    public ResponseEntity<ApiResponse<RegistrationResponse>> registerOrganization(
            @Valid @RequestBody RegisterOrganizationRequest request) {
        RegistrationResponse response = RegistrationResponse.from(registrationService.register(
                request.organizationName(),
                request.firstName(),
                request.lastName(),
                request.email(),
                request.password()));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(response));
    }

    @PostMapping("/authentication/login")
    public ResponseEntity<ApiResponse<RegistrationResponse>> login(
            @Valid @RequestBody LoginRequest request) {
        RegistrationResponse response = RegistrationResponse.from(
                authenticationService.login(request.email(), request.password()));
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/authentication/refresh")
    public ResponseEntity<ApiResponse<RegistrationResponse>> refresh(
            @Valid @RequestBody RefreshTokenRequest request) {
        RegistrationResponse response = RegistrationResponse.from(
                authenticationTokenService.refresh(request.refreshToken()));
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/authentication/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
            @Valid @RequestBody RefreshTokenRequest request) {
        authenticationTokenService.revoke(request.refreshToken());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @PostMapping("/authentication/request-password-reset")
    public ResponseEntity<ApiResponse<Void>> requestPasswordReset(
            @Valid @RequestBody RequestPasswordResetRequest request) {
        if (!passwordRecoveryService.available()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(
                ApiResponse.error("Password recovery is temporarily unavailable. Contact support."));
        }
        passwordRecoveryService.requestReset(request.email());
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(ApiResponse.success(null));
    }

    @PostMapping("/authentication/reset-password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(
            @Valid @RequestBody ResetPasswordRequest request) {
        if (!passwordRecoveryService.resetPassword(request.token(), request.password())) {
            return ResponseEntity.badRequest().body(
                ApiResponse.error("This reset link is invalid or expired. Request a new link."));
        }
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    /**
     * Rotates the session onto another organization the caller belongs to.
     * Validated against the refresh token + an ACTIVE membership in the target
     * org — the old token pair is revoked, the new pair is org-pinned.
     */
    @PostMapping("/authentication/switch-organization")
    public ResponseEntity<ApiResponse<RegistrationResponse>> switchOrganization(
            @Valid @RequestBody SwitchOrganizationRequest request) {
        RegistrationResponse response = RegistrationResponse.from(
                authenticationTokenService.switchOrganization(
                        request.refreshToken(), request.organizationId()));
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    public record SwitchOrganizationRequest(
            @NotBlank String refreshToken,
            @NotNull UUID organizationId) {
    }
}
