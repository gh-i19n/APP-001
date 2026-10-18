package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.UserNotification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface UserNotificationPort {
    List<NotificationEventName> findEventNamesByOrganizationIdAndRecipientIdAndEventIdIn(
        UUID organizationId,
        UUID recipientId,
        Set<UUID> eventIds
    );

    List<UserNotification> findTop100ByOrganizationIdAndRecipientIdOrderByCreatedAtDesc(
        UUID organizationId,
        UUID recipientId
    );

    List<UserNotification> findTop100ByOrganizationIdAndEventIdAndRecipientIdOrderByCreatedAtDesc(
        UUID organizationId,
        UUID eventId,
        UUID recipientId
    );

    Page<UserNotification> findByOrganizationIdAndRecipientId(
        UUID organizationId,
        UUID recipientId,
        Pageable pageable
    );

    Page<UserNotification> findByOrganizationIdAndRecipientIdAndReadAtIsNull(
        UUID organizationId,
        UUID recipientId,
        Pageable pageable
    );

    Page<UserNotification> findByOrganizationIdAndEventIdAndRecipientId(
        UUID organizationId,
        UUID eventId,
        UUID recipientId,
        Pageable pageable
    );

    Page<UserNotification> findByOrganizationIdAndEventIdAndRecipientIdAndReadAtIsNull(
        UUID organizationId,
        UUID eventId,
        UUID recipientId,
        Pageable pageable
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

    long countByOrganizationIdAndRecipientIdAndReadAtIsNull(
        UUID organizationId,
        UUID recipientId
    );

    long countByOrganizationIdAndEventIdAndRecipientIdAndReadAtIsNull(
        UUID organizationId,
        UUID eventId,
        UUID recipientId
    );

    int markUnreadAsRead(UUID organizationId, UUID recipientId, java.time.Instant readAt);

    int markEventUnreadAsRead(
        UUID organizationId,
        UUID eventId,
        UUID recipientId,
        java.time.Instant readAt
    );

    Optional<UserNotification> findByIdAndOrganizationIdAndRecipientId(
        UUID id,
        UUID organizationId,
        UUID recipientId
    );

    UserNotification saveNotification(UserNotification notification);
}
