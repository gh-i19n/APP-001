package org.i19n.eventorch.modules.event.application.command;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.enums.DeliverableStatus;

import java.time.LocalDate;

@Getter
@RequiredArgsConstructor
public class DeliverableCommand {

    private final String description;
    private final DeliverableStatus status;
    private final LocalDate dueDate;
}
