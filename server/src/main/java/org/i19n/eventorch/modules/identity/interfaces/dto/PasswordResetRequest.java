package org.i19n.eventorch.modules.identity.interfaces.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body of "send me a reset link": just the email the user typed. */
public record PasswordResetRequest(
    @NotBlank @Email @Size(max = 320) String email
) {}
