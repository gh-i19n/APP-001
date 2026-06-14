package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.EventClientContactPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventClientContact;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EventClientContactRepository extends JpaRepository<EventClientContact, UUID>, EventClientContactPort {

    List<EventClientContact> findByEventIdOrderByCreatedAtAsc(UUID eventId);

    Optional<EventClientContact> findByIdAndEventId(UUID id, UUID eventId);

    void deleteByIdAndEventId(UUID id, UUID eventId);
}
