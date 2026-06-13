package org.i19n.eventorch.modules.event.intake.infrastructure.repository;

import org.i19n.eventorch.modules.event.intake.domain.planning.EventFieldMetadata;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface EventFieldMetadataRepository extends JpaRepository<EventFieldMetadata, UUID> {

    List<EventFieldMetadata> findByEventIdOrderByFieldPathAsc(UUID eventId);

    void deleteByEventId(UUID eventId);
}
