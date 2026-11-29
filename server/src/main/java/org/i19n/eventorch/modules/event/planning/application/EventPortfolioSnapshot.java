package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.domain.model.Event;

import java.time.LocalDate;
import java.util.List;

/** A portfolio-wide view over exactly the events visible to the current member. */
public record EventPortfolioSnapshot(
    LocalDate asOf,
    boolean organizationWide,
    long totalEvents,
    long activeEvents,
    long conceptEvents,
    long coordinationEvents,
    List<Event> upcomingEvents
) {}
