package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CorporateEventPlanRepository
    extends JpaRepository<CorporateEventPlan, UUID>, CorporateEventPlanPort {

    @Override
    default Optional<CorporateEventPlan> findCorporateEventPlanById(UUID id) {
        return findById(id);
    }

    Optional<CorporateEventPlan> findFirstByEventIdOrderByCreatedAtDesc(UUID eventId);
}
