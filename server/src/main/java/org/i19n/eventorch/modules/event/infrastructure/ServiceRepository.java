package org.i19n.eventorch.modules.event.infrastructure;

import org.i19n.eventorch.modules.event.domain.Service;
import org.i19n.eventorch.modules.event.domain.ServiceStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ServiceRepository extends JpaRepository<Service, UUID> {

    List<Service> findByEventIdOrderByCreatedAtAsc(UUID eventId);

    List<Service> findByEventIdAndTiming(UUID eventId, String timing);

    Optional<Service> findByIdAndOrganizationId(UUID id, UUID organizationId);

    Optional<Service> findByEventIdAndCode(UUID eventId, String code);

    @Query("SELECT COUNT(s) FROM Service s WHERE s.eventId = :eventId")
    long countByEventId(@Param("eventId") UUID eventId);

    @Query("SELECT COUNT(s) FROM Service s WHERE s.eventId = :eventId AND s.status = :status")
    long countByEventIdAndStatus(@Param("eventId") UUID eventId, @Param("status") ServiceStatus status);
}
