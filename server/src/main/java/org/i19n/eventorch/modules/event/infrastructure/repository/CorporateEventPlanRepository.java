package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CorporateEventPlanRepository extends JpaRepository<CorporateEventPlan, UUID> {

    Optional<CorporateEventPlan> findByBriefId(UUID briefId);

    Optional<CorporateEventPlan> findFirstByEventIdOrderByCreatedAtDesc(UUID eventId);
}
