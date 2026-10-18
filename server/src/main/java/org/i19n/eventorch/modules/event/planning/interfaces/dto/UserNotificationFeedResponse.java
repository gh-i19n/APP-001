package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.collaboration.UserNotificationFeed;

import java.util.List;

public record UserNotificationFeedResponse(
    List<UserNotificationResponse> items,
    int page,
    int size,
    long totalItems,
    long unreadCount,
    boolean hasNext,
    boolean hasPrevious
) {
    public static UserNotificationFeedResponse from(UserNotificationFeed feed) {
        return new UserNotificationFeedResponse(
            feed.items().stream()
                .map(item -> UserNotificationResponse.from(
                    item, feed.eventNames().get(item.getEventId())))
                .toList(),
            feed.page(),
            feed.size(),
            feed.totalItems(),
            feed.unreadCount(),
            feed.hasNext(),
            feed.hasPrevious()
        );
    }
}
