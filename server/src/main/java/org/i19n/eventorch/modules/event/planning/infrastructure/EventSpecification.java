package org.i19n.eventorch.modules.event.planning.infrastructure;

import jakarta.persistence.criteria.Predicate;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStatus;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public final class EventSpecification {

    private EventSpecification() {}

    public static Specification<Event> build(UUID organizationId, EventStatus status, String search) {
        return build(organizationId, status, search, null);
    }

    /**
     * @param restrictToEventIds when non-null, limits results to these event IDs
     *     (membership scoping for non-admin users). Null means no restriction.
     */
    public static Specification<Event> build(
            UUID organizationId, EventStatus status, String search,
            Collection<UUID> restrictToEventIds) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            predicates.add(cb.equal(root.get("organizationId"), organizationId));

            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }

            if (search != null && !search.isBlank()) {
                predicates.add(cb.like(
                    cb.lower(root.get("name")),
                    "%" + search.toLowerCase() + "%"
                ));
            }

            if (restrictToEventIds != null) {
                predicates.add(root.get("id").in(restrictToEventIds));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
