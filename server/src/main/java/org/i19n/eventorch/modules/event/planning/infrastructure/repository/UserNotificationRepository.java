package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.UserNotificationPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.UserNotification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface UserNotificationRepository
    extends JpaRepository<UserNotification, UUID>, UserNotificationPort {
    @Override
    default UserNotification saveNotification(UserNotification notification) {
        return save(notification);
    }
}
