package org.i19n.eventorch.modules.event.planning.application.collaboration;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.UserNotification;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** A recipient-scoped page of notifications and the exact unread total. */
public record UserNotificationFeed(
    List<UserNotification> items,
    int page,
    int size,
    long totalItems,
    long unreadCount,
    boolean hasNext,
    boolean hasPrevious,
    Map<UUID, String> eventNames
) {
    public UserNotificationFeed {
        items = List.copyOf(items);
        eventNames = Map.copyOf(eventNames);
    }
}
