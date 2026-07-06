package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.EventToolActivation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EventToolActivationRepository extends JpaRepository<EventToolActivation, UUID> {

    List<EventToolActivation> findByEventIdAndActiveTrue(UUID eventId);

    List<EventToolActivation> findByEventId(UUID eventId);

    Optional<EventToolActivation> findByEventIdAndToolId(UUID eventId, String toolId);
}
