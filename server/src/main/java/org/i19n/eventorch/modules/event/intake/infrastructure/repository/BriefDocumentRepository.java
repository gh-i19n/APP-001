package org.i19n.eventorch.modules.event.intake.infrastructure.repository;

import org.i19n.eventorch.modules.event.intake.domain.planning.BriefDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface BriefDocumentRepository extends JpaRepository<BriefDocument, UUID> {

    List<BriefDocument> findByEventIdOrderByVersionNumberDesc(UUID eventId);

    long countByEventId(UUID eventId);
}
