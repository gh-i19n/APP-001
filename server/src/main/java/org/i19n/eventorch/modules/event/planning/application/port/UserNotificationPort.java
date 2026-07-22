package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.UserNotification;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserNotificationPort {
    List<UserNotification> findTop100ByOrganizationIdAndRecipientIdOrderByCreatedAtDesc(
        UUID organizationId,
        UUID recipientId
    );

    List<UserNotification> findTop100ByOrganizationIdAndEventIdAndRecipientIdOrderByCreatedAtDesc(
        UUID organizationId,
        UUID eventId,
        UUID recipientId
    );

    List<UserNotification> findByOrganizationIdAndEventIdAndRecipientIdAndReadAtIsNull(
        UUID organizationId,
        UUID eventId,
        UUID recipientId
    );

    List<UserNotification> findByOrganizationIdAndRecipientIdAndReadAtIsNull(
        UUID organizationId,
        UUID recipientId
    );

    Optional<UserNotification> findByIdAndOrganizationIdAndRecipientId(
        UUID id,
        UUID organizationId,
        UUID recipientId
    );

    UserNotification saveNotification(UserNotification notification);
}
