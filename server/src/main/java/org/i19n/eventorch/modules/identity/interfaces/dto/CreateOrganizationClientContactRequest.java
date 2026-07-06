package org.i19n.eventorch.modules.identity.interfaces.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record CreateOrganizationClientContactRequest(
    @NotBlank String name,
    @NotBlank @Email String email,
    String role
) {}
