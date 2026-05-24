package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.model.Service;
import org.i19n.eventorch.modules.event.domain.enums.ServiceStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ServiceRepository extends JpaRepository<Service, UUID> {

    List<Service> findByEventIdOrderByCreatedAtAsc(UUID eventId);

    Optional<Service> findByIdAndOrganizationId(UUID id, UUID organizationId);

    //    TODO:Bad practice
    @Query("SELECT COUNT(s) FROM Service s WHERE s.eventId = :eventId")
    long countByEventId(@Param("eventId") UUID eventId);

    //    TODO:Bad practice
    @Query("SELECT COUNT(s) FROM Service s WHERE s.eventId = :eventId AND s.status = :status")
    long countByEventIdAndStatus(@Param("eventId") UUID eventId, @Param("status") ServiceStatus status);
}
