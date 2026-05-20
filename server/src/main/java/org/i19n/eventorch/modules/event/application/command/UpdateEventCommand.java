package org.i19n.eventorch.modules.event.application.command;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.enums.EventType;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@RequiredArgsConstructor
public class UpdateEventCommand {

    private final String name;
    private final String description;
    private final EventType eventType;
    private final String venueName;
    private final String venueAddress;
    private final String timezone;
    private final LocalDate startDate;
    private final LocalDate endDate;
    private final Integer attendeeCount;
    private final BigDecimal planningBudget;
}
