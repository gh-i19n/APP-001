package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotBlank;

public record CreateClientContactRequest(@NotBlank String name, @NotBlank String email, String role) {}
