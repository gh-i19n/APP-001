package org.i19n.eventorch.modules.identity.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.application.PasswordResetService;
import org.i19n.eventorch.modules.identity.interfaces.dto.PasswordResetConfirmRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.PasswordResetRequest;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * HTTP entry points for the forgot-password flow. Both sit under
 * {@code /api/v1/authentication/**}, which the security configuration leaves
 * public — the caller is by definition signed out. Each handler only parses
 * the request and delegates to {@link PasswordResetService}.
 */
@RestController
@RequestMapping("/api/v1/authentication/password-reset")
@RequiredArgsConstructor
public class PasswordResetController {

    private final PasswordResetService passwordResetService;

    /**
     * Requests a reset link. Always answers 200 with no data, whether or not
     * the email belongs to an account, so the endpoint can't reveal who is
     * registered.
     */
    @PostMapping("/request")
    public ResponseEntity<ApiResponse<Void>> requestReset(@Valid @RequestBody PasswordResetRequest request) {
        passwordResetService.requestReset(request.email());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    /** Redeems a reset link and sets the new password; 400 if the link is invalid or expired. */
    @PostMapping("/confirm")
    public ResponseEntity<ApiResponse<Void>> confirmReset(@Valid @RequestBody PasswordResetConfirmRequest request) {
        passwordResetService.confirmReset(request.token(), request.newPassword());
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
