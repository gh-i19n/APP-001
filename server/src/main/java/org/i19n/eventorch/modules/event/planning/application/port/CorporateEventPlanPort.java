package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;

import java.util.Optional;
import java.util.UUID;

public interface CorporateEventPlanPort {
    Optional<CorporateEventPlan> findCorporateEventPlanById(UUID id);

    Optional<CorporateEventPlan> findFirstByEventIdOrderByCreatedAtDesc(UUID eventId);
}

