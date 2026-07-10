package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;

public record EventStageStatesResponse(
    StageStatus concept,
    StageStatus coordination,
    StageStatus control,
    StageStatus culmination,
    StageStatus closeout,
    EventStage currentStage
) {
    public static EventStageStatesResponse from(Event event) {
        return new EventStageStatesResponse(
            event.getConceptStageStatus(),
            event.getCoordinationStageStatus(),
            event.getControlStageStatus(),
            event.getCulminationStageStatus(),
            event.getCloseoutStageStatus(),
            event.currentStage()
        );
    }
}
