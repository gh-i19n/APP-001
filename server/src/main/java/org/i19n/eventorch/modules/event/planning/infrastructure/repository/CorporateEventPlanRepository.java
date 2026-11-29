package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.util.Optional;
import java.util.UUID;

public interface CorporateEventPlanRepository
    extends JpaRepository<CorporateEventPlan, UUID>, CorporateEventPlanPort {

    @Override
    default Optional<CorporateEventPlan> findCorporateEventPlanById(UUID id) {
        return findById(id);
    }

    Optional<CorporateEventPlan> findFirstByEventIdOrderByCreatedAtDesc(UUID eventId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select plan from CorporateEventPlan plan where plan.id = :planId")
    Optional<CorporateEventPlan> lockById(@Param("planId") UUID planId);
}
