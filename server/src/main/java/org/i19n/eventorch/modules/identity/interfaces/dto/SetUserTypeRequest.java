package org.i19n.eventorch.modules.identity.interfaces.dto;

import jakarta.validation.constraints.NotBlank;

public record SetUserTypeRequest(
    @NotBlank String userType
) {}
