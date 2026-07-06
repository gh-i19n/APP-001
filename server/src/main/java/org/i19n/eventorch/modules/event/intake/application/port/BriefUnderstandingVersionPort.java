package org.i19n.eventorch.modules.event.intake.application.port;

import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstandingVersion;

import java.util.Optional;
import java.util.UUID;

public interface BriefUnderstandingVersionPort {
    Optional<BriefUnderstandingVersion> findVersionById(UUID id);

    BriefUnderstandingVersion saveVersion(BriefUnderstandingVersion version);
}
