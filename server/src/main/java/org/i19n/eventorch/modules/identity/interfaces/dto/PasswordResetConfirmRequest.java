package org.i19n.eventorch.modules.identity.interfaces.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.nio.charset.StandardCharsets;

/**
 * Body of "set my new password": the token from the emailed link plus the new
 * password. The minimum length matches registration's rule; the maximum keeps
 * the input within BCrypt's 72-byte limit so no silent truncation happens.
 */
public record PasswordResetConfirmRequest(
    @NotBlank @Size(max = 128) String token,
    @NotBlank @Size(min = 8, max = 72) String newPassword
) {

    /**
     * BCrypt's limit is 72 BYTES, and {@code @Size} counts characters — an
     * accented or non-Latin password can be under 72 characters yet over 72
     * bytes. Bean Validation runs this "isX" getter as an extra constraint so
     * such input fails validation cleanly instead of the encoder throwing.
     */
    @AssertTrue(message = "must be 72 bytes or fewer")
    public boolean isNewPasswordWithinBcryptLimit() {
        return newPassword == null || newPassword.getBytes(StandardCharsets.UTF_8).length <= 72;
    }
}
