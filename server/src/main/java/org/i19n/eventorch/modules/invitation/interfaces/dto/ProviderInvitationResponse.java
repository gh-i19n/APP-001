package org.i19n.eventorch.modules.invitation.interfaces.dto;

import org.i19n.eventorch.modules.invitation.domain.model.ProviderInvitation;

import java.time.Instant;
import java.util.UUID;

public record ProviderInvitationResponse(
    UUID id,
    UUID serviceId,
    UUID serviceRequirementId,
    UUID providerId,
    String token,
    String status,
    String channel,
    String phoneSnapshot,
    Instant sentAt,
    Instant respondedAt,
    Instant expiresAt
) {
    public static ProviderInvitationResponse from(ProviderInvitation i) {
        return new ProviderInvitationResponse(
            i.getId(), i.getServiceId(), i.getServiceRequirementId(),
            i.getProviderId(), i.getToken(), i.getStatus().name(),
            i.getChannel().name(), i.getPhoneSnapshot(),
            i.getSentAt(), i.getRespondedAt(), i.getExpiresAt()
        );
    }
}
