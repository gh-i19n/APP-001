package org.i19n.eventorch.modules.invitation.application.port;

import org.i19n.eventorch.modules.invitation.domain.enums.InvitationStatus;
import org.i19n.eventorch.modules.invitation.domain.model.ProviderInvitation;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProviderInvitationPort {
    ProviderInvitation saveInvitation(ProviderInvitation invitation);

    Optional<ProviderInvitation> findInvitationById(UUID invitationId);

    Optional<ProviderInvitation> findByToken(String token);

    Optional<ProviderInvitation> findByServiceIdAndProviderIdAndStatus(
        UUID serviceId,
        UUID providerId,
        InvitationStatus status
    );

    List<ProviderInvitation> findByExpiresAtBeforeAndStatus(
        Instant cutoff,
        InvitationStatus status
    );

    List<ProviderInvitation> findByServiceRequirementIdOrderBySentAtDesc(
        UUID serviceRequirementId
    );

    List<ProviderInvitation> findByProviderIdOrderBySentAtDesc(UUID providerId);
}
