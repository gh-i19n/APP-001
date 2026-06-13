package org.i19n.eventorch.modules.invitation.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record InviteProviderRequest(
    @NotNull UUID serviceRequirementId,
    @NotNull UUID providerId,
    @NotBlank String providerName,
    @NotBlank String providerPhone,
    @NotBlank String serviceName,
    @NotBlank String eventName,
    String eventDate
) {}
