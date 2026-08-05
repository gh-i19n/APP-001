package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.stereotype.Service;

/**
 * Marks a lifecycle stage ready after the canonical readiness service has
 * validated it. ADR-020 removes the former Concept-estimate import side effect:
 * stage progression must not manufacture Coordination scope or money.
 */
@Service
@RequiredArgsConstructor
public class MarkStageReadyService {

    private final EventService eventService;

    /** Delegates one stage transition without creating unrelated domain records. */
    public Event markStageReady(String idOrSlug, EventStage stage) {
        return eventService.markStageReady(idOrSlug, stage);
    }
}
