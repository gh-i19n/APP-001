package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;

public record EventPhaseStatesResponse(
    PhaseStatus planning,
    PhaseStatus promotion,
    PhaseStatus coordination,
    PhaseStatus eventDay,
    PhaseStatus postEvent
) {
    public static EventPhaseStatesResponse from(Event event) {
        return new EventPhaseStatesResponse(
            event.getPlanningPhaseStatus(),
            event.getPromotionPhaseStatus(),
            event.getCoordinationPhaseStatus(),
            event.getEventDayPhaseStatus(),
            event.getPostEventPhaseStatus()
        );
    }
}
