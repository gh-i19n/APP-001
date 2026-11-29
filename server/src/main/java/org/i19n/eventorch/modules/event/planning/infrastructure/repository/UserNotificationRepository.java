package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.UserNotificationPort;
import org.i19n.eventorch.modules.event.planning.application.port.NotificationEventName;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.UserNotification;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.UUID;
import java.util.List;
import java.util.Set;

public interface UserNotificationRepository
    extends JpaRepository<UserNotification, UUID>, UserNotificationPort {
    @Override
    @Query("""
        select new org.i19n.eventorch.modules.event.planning.application.port.NotificationEventName(
            notification.eventId, eventRecord.name)
        from UserNotification notification
        join Event eventRecord
          on eventRecord.id = notification.eventId
         and eventRecord.organizationId = notification.organizationId
        where notification.organizationId = :organizationId
          and notification.recipientId = :recipientId
          and notification.eventId in :eventIds
        """)
    List<NotificationEventName> findEventNamesByOrganizationIdAndRecipientIdAndEventIdIn(
        @Param("organizationId") UUID organizationId,
        @Param("recipientId") UUID recipientId,
        @Param("eventIds") Set<UUID> eventIds
    );

    @Override
    default UserNotification saveNotification(UserNotification notification) {
        return save(notification);
    }

    @Override
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
        update UserNotification notification
        set notification.readAt = :readAt
        where notification.organizationId = :organizationId
          and notification.recipientId = :recipientId
          and notification.readAt is null
        """)
    int markUnreadAsRead(
        @Param("organizationId") UUID organizationId,
        @Param("recipientId") UUID recipientId,
        @Param("readAt") Instant readAt
    );

    @Override
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
        update UserNotification notification
        set notification.readAt = :readAt
        where notification.organizationId = :organizationId
          and notification.eventId = :eventId
          and notification.recipientId = :recipientId
          and notification.readAt is null
        """)
    int markEventUnreadAsRead(
        @Param("organizationId") UUID organizationId,
        @Param("eventId") UUID eventId,
        @Param("recipientId") UUID recipientId,
        @Param("readAt") Instant readAt
    );
}
