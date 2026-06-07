package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.model.BriefVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface BriefVersionRepository extends JpaRepository<BriefVersion, UUID> {

    List<BriefVersion> findByEventIdOrderByVersionNumberDesc(UUID eventId);

    int countByEventId(UUID eventId);
}
