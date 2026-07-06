package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.model.Event;

import java.util.Optional;
import java.util.UUID;

public interface EventCollaborationPort {
    Optional<Event> findEventById(UUID id);

    Event saveEvent(Event event);

    default Optional<Event> findEventByIdOrSlug(String idOrSlug, UUID organizationId) {
        try {
            return findEventById(UUID.fromString(idOrSlug));
        } catch (IllegalArgumentException e) {
            return findBySlugAndOrganizationId(idOrSlug, organizationId);
        }
    }

    Optional<Event> findBySlugAndOrganizationId(String slug, UUID organizationId);
}
