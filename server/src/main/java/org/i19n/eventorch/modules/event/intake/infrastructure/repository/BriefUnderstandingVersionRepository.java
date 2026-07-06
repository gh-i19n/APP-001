package org.i19n.eventorch.modules.event.intake.infrastructure.repository;

import org.i19n.eventorch.modules.event.intake.application.port.BriefUnderstandingVersionPort;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstandingVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface BriefUnderstandingVersionRepository
    extends JpaRepository<BriefUnderstandingVersion, UUID>, BriefUnderstandingVersionPort {

    @Override
    default Optional<BriefUnderstandingVersion> findVersionById(UUID id) {
        return findById(id);
    }

    @Override
    default BriefUnderstandingVersion saveVersion(BriefUnderstandingVersion version) {
        return save(version);
    }

    Optional<BriefUnderstandingVersion> findByUnderstandingIdAndVersionNumber(
        UUID understandingId,
        int versionNumber
    );
}
