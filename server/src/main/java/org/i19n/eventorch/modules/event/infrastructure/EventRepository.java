package org.i19n.eventorch.modules.event.infrastructure;

import org.i19n.eventorch.modules.event.domain.Event;
import org.i19n.eventorch.modules.event.domain.EventStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface EventRepository extends JpaRepository<Event, UUID> {

    /** Tenant-scoped list of all events (newest first expected via Pageable sort). */
    Page<Event> findByOrganizationId(UUID organizationId, Pageable pageable);

    /** Tenant-scoped list filtered by status. */
    Page<Event> findByOrganizationIdAndStatus(UUID organizationId, EventStatus status, Pageable pageable);

    /** Tenant-scoped search by event name (case-insensitive substring). */
    Page<Event> findByOrganizationIdAndNameContainingIgnoreCase(
        UUID organizationId, String name, Pageable pageable);

    /** Tenant-scoped list filtered by status and event name. */
    Page<Event> findByOrganizationIdAndStatusAndNameContainingIgnoreCase(
        UUID organizationId, EventStatus status, String name, Pageable pageable);

    /** Tenant-scoped fetch by composite key — used for GET / PUT / DELETE / PATCH. */
    Optional<Event> findByIdAndOrganizationId(UUID id, UUID organizationId);
}
