package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.model.PlannedService;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PlannedServiceRepository extends JpaRepository<PlannedService, UUID> {

    List<PlannedService> findByEventIdOrderByCreatedAtAsc(UUID eventId);

    long countByEventId(UUID eventId);

    void deleteByEventId(UUID eventId);
}
