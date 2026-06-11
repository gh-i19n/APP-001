package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.planning.BriefUnderstanding;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface BriefUnderstandingRepository extends JpaRepository<BriefUnderstanding, UUID> {

    Optional<BriefUnderstanding> findByPlanId(UUID planId);
}
