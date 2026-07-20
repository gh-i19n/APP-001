package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface EventRepository
    extends JpaRepository<Event, UUID>, JpaSpecificationExecutor<Event>, EventCollaborationPort {

    @Override
    default Optional<Event> findEventById(UUID id) {
        return findById(id);
    }

    @Override
    default Event saveEvent(Event event) {
        return save(event);
    }

    /** Tenant-scoped fetch by composite key — used for GET / PUT / DELETE / PATCH. */
    Optional<Event> findByIdAndOrganizationId(UUID id, UUID organizationId);

    /** Tenant-scoped slug lookup — used when URL param is a slug rather than a UUID. */
    Optional<Event> findBySlugAndOrganizationId(String slug, UUID organizationId);

    @Query(value = """
        SELECT *
        FROM {h-schema}events
        WHERE organization_id = :organizationId
          AND LEFT(REPLACE(id::text, '-', ''), 6) = :idPrefix
        LIMIT 1
        """, nativeQuery = true)
    Optional<Event> findByIdPrefixAndOrganizationId(
        @Param("idPrefix") String idPrefix,
        @Param("organizationId") UUID organizationId
    );
}
