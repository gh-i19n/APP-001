package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.EventPortfolioSnapshot;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record EventPortfolioSnapshotResponse(
    LocalDate asOf,
    String scope,
    long totalEvents,
    long activeEvents,
    long conceptEvents,
    long coordinationEvents,
    List<UpcomingEvent> upcomingEvents
) {
    public static EventPortfolioSnapshotResponse from(EventPortfolioSnapshot snapshot) {
        return new EventPortfolioSnapshotResponse(
            snapshot.asOf(),
            snapshot.organizationWide() ? "ORGANIZATION" : "TEAM",
            snapshot.totalEvents(),
            snapshot.activeEvents(),
            snapshot.conceptEvents(),
            snapshot.coordinationEvents(),
            snapshot.upcomingEvents().stream().map(UpcomingEvent::from).toList()
        );
    }

    public record UpcomingEvent(
        UUID id,
        String slug,
        String name,
        EventType eventType,
        EventStatus status,
        LocalDate startDate
    ) {
        public static UpcomingEvent from(Event event) {
            return new UpcomingEvent(event.getId(), event.getSlug(), event.getName(),
                event.getEventType(), event.getStatus(), event.getStartDate());
        }
    }
}
