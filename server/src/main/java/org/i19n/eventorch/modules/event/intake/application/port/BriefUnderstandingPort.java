package org.i19n.eventorch.modules.event.intake.application.port;

import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;

import java.util.Optional;
import java.util.UUID;

public interface BriefUnderstandingPort {
    Optional<BriefUnderstanding> findByPlanId(UUID planId);

    Optional<BriefUnderstanding> findByEventId(UUID eventId);

    BriefUnderstanding saveUnderstanding(BriefUnderstanding understanding);
}
