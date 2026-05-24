package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.planning.MissingField;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface MissingFieldRepository extends JpaRepository<MissingField, UUID> {

    List<MissingField> findByPlanIdOrderByPhaseAscSeverityAsc(UUID planId);

    List<MissingField> findByPlanIdAndPhase(UUID planId, String phase);

    void deleteByPlanId(UUID planId);
}
