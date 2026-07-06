package org.i19n.eventorch.modules.event.intake.infrastructure.repository;

import org.i19n.eventorch.modules.event.intake.application.port.BriefUnderstandingPort;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface BriefUnderstandingRepository
    extends JpaRepository<BriefUnderstanding, UUID>, BriefUnderstandingPort {

    Optional<BriefUnderstanding> findByPlanId(UUID planId);

    Optional<BriefUnderstanding> findByEventId(UUID eventId);

    @Override
    default BriefUnderstanding saveUnderstanding(BriefUnderstanding understanding) {
        return save(understanding);
    }
}
