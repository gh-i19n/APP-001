package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.UserNotification;

import java.time.Instant;
import java.util.UUID;

public record UserNotificationResponse(
    UUID id,
    UUID eventId,
    UUID recipientId,
    String notificationType,
    String title,
    String body,
    String entityType,
    UUID entityId,
    String eventName,
    Instant readAt,
    Instant createdAt
) {
    public static UserNotificationResponse from(UserNotification notification) {
        return from(notification, null);
    }

    public static UserNotificationResponse from(UserNotification notification, String eventName) {
        return new UserNotificationResponse(
            notification.getId(),
            notification.getEventId(),
            notification.getRecipientId(),
            notification.getNotificationType(),
            notification.getTitle(),
            notification.getBody(),
            notification.getEntityType(),
            notification.getEntityId(),
            eventName,
            notification.getReadAt(),
            notification.getCreatedAt()
        );
    }
}
