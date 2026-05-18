package org.i19n.eventorch.modules.event.application.command;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Getter
@RequiredArgsConstructor
public class CreateServiceCommand {

    private final String name;
    private final ServiceTiming timing;
    private final UUID providerId;
    private final String providerName;
    private final BigDecimal budgetPlanned;
    private final LocalDate scheduleStart;
    private final LocalDate scheduleEnd;
    private final String notes;
    private final List<DeliverableCommand> deliverables;
}
